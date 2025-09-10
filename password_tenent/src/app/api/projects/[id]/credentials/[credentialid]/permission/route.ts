import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { verifyAdminOrSuperAdmin } from "@/lib/role-checker";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string; credentialid: string }> }
) {
  const resolvedParams = await params;
  const credential_id = resolvedParams.credentialid;
  const project_id = resolvedParams.id;
  const actor_id = req.headers.get("x-user-id") as string | null;

  if (!credential_id) {
    return NextResponse.json(
      { error: "Missing credential_id in route params" },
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

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("credential_permissions")
    .select(
      `
      id,
      user_id,
      permission,
      granted_at,
      users:user_id ( email )
    `
    )
    .eq("credential_id", credential_id)
    .order("granted_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 200 });
}
