'use server';

import { createServerClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

export async function getDashboardData(tenantId: string) {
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
}

export async function getProjectDetails(projectId: string) {
  const supabase =  await createServerClient();
  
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
  const credentialsWithPermissions = await Promise.all(
    credentials.map(async (credential) => {
      const { data: permissions, error: permError } = await supabase
        .from('permissions')
        .select('*')
        .eq('credential_id', credential.id);

      return {
        ...credential,
        permissions: permError ? [] : permissions || [],
      };
    })
  );

  return {
    project,
    credentials: credentialsWithPermissions,
  };
}
