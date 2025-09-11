import { createClient } from "@/utils/supabase/server";

export async function verifyAdminOrSuperAdmin(
  user_id: string,
  credential_id: string
) {
  const supabase = await createClient();

  // Get tenant_id from credential -> project -> tenant
  const { data: credData, error: credError } = await supabase
    .from("credentials")
    .select("project_id")
    .eq("id", credential_id)
    .single();
  console.log(credData, "datataat");
  if (credError || !credData) return false;

  const { data: projectData, error: projError } = await supabase
    .from("projects")
    .select("tenant_id")
    .eq("id", credData.project_id)
    .single();
  console.log(projectData, "datatata");
  if (projError || !projectData) return false;

  const tenantId = projectData.tenant_id;

  // Check if user is admin/manager/super_admin for that tenant
  const { data: memberData, error: memberError } = await supabase
    .from("tenant_members")
    .select("role")
    .eq("user_id", user_id)
    .eq("tenant_id", tenantId)
    .single();
  console.log(memberData, "dadadada");
  if (memberError || !memberData) return false;

  return ["admin", "manager", "super_admin"].includes(memberData.role);
}
