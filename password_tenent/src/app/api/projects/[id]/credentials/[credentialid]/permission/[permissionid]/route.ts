import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function verifyAdminOrSuperAdmin(
  userId: string,
  credentialId: string
): Promise<boolean> {
  const supabase = await  createClient({ useServiceRole: true });

  // Check if user is super_admin globally
  const { data: superAdminData, error: superAdminError } = await supabase
    .from("super_admins")
    .select("user_id")
    .eq("user_id", userId)
    .single();

  if (superAdminError) {
    console.error("Error checking super_admin:", superAdminError);
    return false;
  }
  if (superAdminData) {
    return true;
  }

  // If not super_admin, check tenant membership with role admin or super_admin
  // First, get the tenant_id for the given credentialId
  const projectRes = await supabase
    .from("projects")
    .select("tenant_id")
    .eq("id", credentialId)
    .limit(1)
    .single();

  const tenantIds = projectRes.data ? [projectRes.data.tenant_id] : [];

  const { data, error } = await supabase
    .from("tenant_members")
    .select("role")
    .eq("user_id", userId)
    .in("tenant_id", tenantIds);

  if (error) {
    console.error("Error checking tenant member role:", error);
    return false;
  }

  if (data && data.length > 0) {
    // Check if role includes admin or super_admin
    const hasAdminRole = data.some(
      (tm) => tm.role === "admin" || tm.role === "super_admin"
    );
    return hasAdminRole;
  }

  return false;
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; credentialid: string; permissionid: string }> }
) {
  const { id: project_id, credentialid: credential_id, permissionid } = await context.params;
  const actor_id = req.headers.get("x-user-id");

  if (!actor_id) {
    return NextResponse.json({ error: "Missing x-user-id header" }, { status: 401 });
  }

  const hasRole = await verifyAdminOrSuperAdmin(actor_id, credential_id);
  if (!hasRole) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { permission } = body;

  if (!permission) {
    return NextResponse.json({ error: "Missing permission" }, { status: 400 });
  }

  const supabase = await createClient({ useServiceRole: true });

  const { data, error } = await supabase
    .from("credential_permissions")
    .update({ permission })
    .eq("id", permissionid)
    .select()
    .single();

  if (error) {
    console.error("Supabase update error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string; credentialid: string; permissionid: string }> }
) {
  const { id: project_id, credentialid: credential_id, permissionid } = await context.params;
  const actor_id = req.headers.get("x-user-id");

  if (!actor_id) {
    return NextResponse.json({ error: "Missing x-user-id header" }, { status: 401 });
  }

  const hasRole = await verifyAdminOrSuperAdmin(actor_id, credential_id);
  if (!hasRole) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const supabase = await createClient({ useServiceRole: true });

  const { error } = await supabase
    .from("credential_permissions")
    .delete()
    .eq("id", permissionid);

  if (error) {
    console.error("Supabase delete error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
