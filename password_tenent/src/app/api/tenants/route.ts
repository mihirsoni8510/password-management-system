import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // tenants joined with tenant_members to filter by user
  const { data, error } = await supabase
    .from("tenants")
    .select(
      `
      id,
      name,
      metadata,
      created_at,
      tenant_members!inner (role),
      projects (id, name, description, created_at)
    `
    )
    .eq("tenant_members.user_id", user.id);

  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 });

  const tenants = data.map((t) => ({
    id: t.id,
    name: t.name,
    metadata: t.metadata,
    created_at: t.created_at,
    role: t.tenant_members[0]?.role,
    projects: t.projects || [],
  }));

  return NextResponse.json(tenants);
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { name, metadata } = body;

  if (!name)
    return NextResponse.json({ error: "Name is required" }, { status: 400 });

  const { data: tenant, error } = await supabase
    .from("tenants")
    .insert([{ name, metadata: metadata || {} }])
    .select()
    .single();

  if (error) {
    console.error("Tenant insert failed:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const { error: memberError } = await supabase
    .from("tenant_members")
    .insert([{ tenant_id: tenant.id, user_id: user.id, role: "super_admin" }]);

  if (memberError) {
    console.error("Tenant member insert failed:", memberError);
    return NextResponse.json({ error: memberError.message }, { status: 500 });
  }

  return NextResponse.json(tenant);
}
