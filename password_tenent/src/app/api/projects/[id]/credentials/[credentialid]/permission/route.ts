import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { verifyAdminOrSuperAdmin } from "@/lib/role-checker";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string; credentialid: string }> }
) {

  const { id: project_id, credentialid: credential_id } = await context.params;
  const actor_id = req.headers.get("x-user-id");

  if (!credential_id || !project_id) {
    return NextResponse.json(
      { error: "Missing credential_id or project_id" },
      { status: 400 }
    );
  }

  if (!actor_id) {
    return NextResponse.json(
      { error: "Missing x-user-id header" },
      { status: 401 }
    );
  }

  const hasRole = await verifyAdminOrSuperAdmin(actor_id, credential_id);
  if (!hasRole) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const supabase = await createClient({ useServiceRole: true });

  const { data, error } = await supabase
  .from("credential_permissions")
  .select("id, user_id, permission, granted_at")
  .eq("credential_id", credential_id)
  .order("granted_at", { ascending: false });


  if (error) {
    console.error("Supabase error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
