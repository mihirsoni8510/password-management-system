"use server"

import { createServerClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type { Project, ProjectPermissionRecord } from "@/types/types";

// Fetch permissions for a given project
export async function getProjectPermissions(projectId: string): Promise<ProjectPermissionRecord[]> {
  const supabase = await createServerClient();

  const { data, error } = await supabase
    .from("project_permissions")
    .select("project_id, user_id, role, granted_at")
    .eq("project_id", projectId);

  if (error) {
    throw new Error(error.message);
  }

  return (data || []) as ProjectPermissionRecord[];
}

// Grant or update a user's role for a project (upsert on composite PK)
export async function upsertProjectPermission(input: {
  project_id: string;
  user_id: string;
  role: "view" | "manage";
}): Promise<ProjectPermissionRecord> {
  const supabase = await createServerClient();

  const { data, error } = await supabase
    .from("project_permissions")
    .upsert(
      [
        {
          project_id: input.project_id,
          user_id: input.user_id,
          role: input.role,
        },
      ],
      { onConflict: "project_id,user_id" }
    )
    .select("project_id, user_id, role, granted_at")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  // Best-effort revalidation for project listing pages
  revalidatePath(`/dashboard`);
  return data as ProjectPermissionRecord;
}

// Revoke a user's access to a project
export async function revokeProjectPermission(projectId: string, userId: string): Promise<void> {
  const supabase = await createServerClient();

  const { error } = await supabase
    .from("project_permissions")
    .delete()
    .eq("project_id", projectId)
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath(`/dashboard`);
}

// List projects in a tenant that a specific user can access
export async function getProjectsForUserInTenant(
  tenantId: string,
  userId: string
): Promise<Project[]> {
  const supabase = await createServerClient();

  // Join projects with project_permissions on project_id and filter tenant
  const { data, error } = await supabase
    .from("projects")
    .select("id, name, client_name, start_date, tenant_id")
    .eq("tenant_id", tenantId)
    .in(
      "id",
      (
        await supabase
          .from("project_permissions")
          .select("project_id")
          .eq("user_id", userId)
      ).data?.map((r) => r.project_id) || []
    );

  if (error) {
    throw new Error(error.message);
  }

  return (data || []) as unknown as Project[];
}
