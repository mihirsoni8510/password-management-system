import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  const supabase = await createClient();
  const { id } = await params;

  if (!id)
    return NextResponse.json({ error: "Tenant ID required" }, { status: 400 });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: member, error: memberError } = await supabase
    .from("tenant_members")
    .select("role")
    .eq("tenant_id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (memberError || !member)
    return NextResponse.json({ error: "Access denied" }, { status: 403 });

  const { data, error } = await supabase
    .from("tenants")
    .select(
      `
  id,
  name,
  metadata,
  created_at,
  projects (
    id,
    name,
    client_name,
    start_date
  )
    tenant_members (
      role,
      user_id,
      users:auth.users (
        id,
        email,
        user_metadata
      )
    )
`
    )

    .eq("id", id)
    .single();

  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ...(typeof data === "object" && data !== null ? data : {}), role: member.role });
}

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  const supabase = await createClient();
  const { id } = params; // ✅ no Promise here

  if (!id)
    return NextResponse.json({ error: "Tenant ID required" }, { status: 400 });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { name, metadata } = await req.json();

  const { data: member, error: memberError } = await supabase
    .from("tenant_members")
    .select("role")
    .eq("tenant_id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (memberError || !member)
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  if (!["super_admin", "admin"].includes(member.role))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { data, error } = await supabase
    .from("tenants")
    .update({ name, metadata })
    .eq("id", id)
    .select()
    .single();

  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json(data);
}

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  const supabase = await createClient();
  const { id } = params; // ✅ fixed

  if (!id)
    return NextResponse.json({ error: "Tenant ID required" }, { status: 400 });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: member, error: memberError } = await supabase
    .from("tenant_members")
    .select("role")
    .eq("tenant_id", id)
    .eq("user_id", user.id)
    .single();

  if (memberError || !member)
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  if (!["super_admin", "admin"].includes(member.role))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { error } = await supabase.from("tenants").delete().eq("id", id);
  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true });
}
