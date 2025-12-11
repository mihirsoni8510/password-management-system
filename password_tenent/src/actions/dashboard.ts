'use server';

import { createServerClient } from '@/lib/supabase/server';
import { Tenant, Project } from '@/types/types';

export type DashboardData = {
  tenant: Tenant;
  projects: (Project & { credentials_count: number })[];
} | { error: string };

// Global cache for in-flight requests to prevent duplicate calls
const dashboardDataCache = new Map<string, { promise: Promise<DashboardData>; timestamp: number }>();
const CACHE_DURATION_MS = 100; // Keep cached promises for 100ms

export async function getDashboardData(tenantId: string) {
  const now = Date.now();

  // Check if we have a cached promise for this tenant
  const cached = dashboardDataCache.get(tenantId);
  if (cached && (now - cached.timestamp) < CACHE_DURATION_MS) {
    console.log(`[getDashboardData] Reusing cached promise for tenant: ${tenantId}`);
    return cached.promise;
  }

  console.log(`[getDashboardData] Making new request for tenant: ${tenantId}`);

  // Create new promise and cache it
  const promise = (async () => {
    const supabase = await createServerClient();

    // Get tenant details
    const { data: tenant, error: tenantError } = await supabase
      .from('tenants')
      .select('*')
      .eq('id', tenantId)
      .single();

    if (tenantError || !tenant) {
      return { error: tenantError?.message || 'Tenant not found' };
    }

    // Get projects for the tenant
    const { data: projects, error: projectsError } = await supabase
      .from('projects')
      .select('*')
      .eq('tenant_id', tenantId);

    if (projectsError) {
      return { error: projectsError.message };
    }

    // Get credentials count for each project
    const projectsWithCreds = await Promise.all(
      projects.map(async (project) => {
        const { count, error: credsError } = await supabase
          .from('credentials')
          .select('*', { count: 'exact', head: true })
          .eq('project_id', project.id);

        return {
          ...project,
          credentials_count: credsError ? 0 : count || 0,
        };
      })
    );

    return {
      tenant,
      projects: projectsWithCreds,
    };
  })();

  // Cache the promise
  dashboardDataCache.set(tenantId, { promise, timestamp: now });

  // Clean up cache after completion
  promise.finally(() => {
    setTimeout(() => {
      const entry = dashboardDataCache.get(tenantId);
      if (entry && entry.timestamp === now) {
        dashboardDataCache.delete(tenantId);
      }
    }, CACHE_DURATION_MS);
  });

  return promise;
}

export async function getProjectDetails(projectId: string) {
  const supabase = await createServerClient();

  // Get project details
  const { data: project, error: projectError } = await supabase
    .from('projects')
    .select('*, tenant:tenants(*)')
    .eq('id', projectId)
    .single();

  if (projectError || !project) {
    return { error: projectError?.message || 'Project not found' };
  }

  // Get credentials for the project
  const { data: credentials, error: credsError } = await supabase
    .from('credentials')
    .select('*')
    .eq('project_id', projectId);

  if (credsError) {
    return { error: credsError.message };
  }

  // Get permissions for each credential
  // Optimization: Fetch all permissions in one query instead of N+1
  const credentialIds = credentials.map(c => c.id);
  const { data: allPermissions, error: permError } = await supabase
    .from('permissions')
    .select('*')
    .in('credential_id', credentialIds);

  if (permError) {
    console.error("Error fetching permissions:", permError);
    // Don't fail the whole request, just return credentials with empty permissions
  }

  const permissionsByCredentialId = (allPermissions || []).reduce((acc, perm) => {
    if (!acc[perm.credential_id]) {
      acc[perm.credential_id] = [];
    }
    acc[perm.credential_id].push(perm);
    return acc;
  }, {} as Record<string, typeof allPermissions>);

  const credentialsWithPermissions = credentials.map((credential) => ({
    ...credential,
    permissions: permissionsByCredentialId[credential.id] || [],
  }));

  return {
    project,
    credentials: credentialsWithPermissions,
  };
}
