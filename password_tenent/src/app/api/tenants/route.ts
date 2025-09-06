import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server"; // adjust to your path

export async function GET() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // tenants joined with tenant_members to filter by user
  const { data, error } = await supabase
    .from("tenants")
    .select(`
      id,
      name,
      metadata,
      created_at,
      tenant_members!inner (
        role
      )
    `)
    .eq("tenant_members.user_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const tenants = data.map((t) => ({
    id: t.id,
    name: t.name,
    metadata: t.metadata,
    created_at: t.created_at,
    role: t.tenant_members[0]?.role,
  }));

  return NextResponse.json(tenants);
}
