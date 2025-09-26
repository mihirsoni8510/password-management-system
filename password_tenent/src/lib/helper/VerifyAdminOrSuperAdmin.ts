import { createClient } from "@/utils/supabase/server";

export async function verifyAdminOrSuperAdmin(
  user_id: string,
  credential_id: string,
  project_id: string
): Promise<boolean> {
  const supabase = await createClient({ useServiceRole: true });

  // 1. Check if user is global super_admin
  const { data: superAdmin } = await supabase
    .from("super_admins")
    .select("user_id")
    .eq("user_id", user_id)
    .maybeSingle();

  if (superAdmin) return true;

  // 2. Check if user has direct credential permissions
  const { data: permissionData } = await supabase
    .from("credential_permissions")
    .select("user_id")
    .eq("user_id", user_id)
    .eq("credential_id", credential_id)
    .maybeSingle();

  if (permissionData) return true;

  // 3. Get tenant_id from project
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("tenant_id")
    .eq("id", project_id) 
    .maybeSingle();

  if (projectError || !project) {
    console.error("Project not found or error:", projectError);
    return false;
  }

  // 4. Check tenant_members for admin / super_admin
  const { data: tenantMember } = await supabase
    .from("tenant_members")
    .select("role")
    .eq("user_id", user_id)
    .eq("tenant_id", project.tenant_id) 
    .maybeSingle();

  if (tenantMember && (tenantMember.role === "admin" || tenantMember.role === "super_admin")) {
    return true;
  }

  return false;
}
