import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";


export async function GET(
  req: Request,
  context: { params: Promise< { id: string }> }
) {
  const supabase = await createClient();
  const { id } = await  context.params;

  if (!id)
    return NextResponse.json({ error: "Tenant ID required" }, { status: 400 });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Check if user is a member
  const { data: member, error: memberError } = await supabase
    .from("tenant_members")
    .select("role")
    .eq("tenant_id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (memberError || !member)
    return NextResponse.json({ error: "Access denied" }, { status: 403 });

  // Fetch tenant with projects
  const { data, error } = await supabase
    .from("tenants")
    .select(`id, name, metadata, created_at, projects(id, name, description, created_at)`)
    .eq("id", id)
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ...data, role: member.role });
}

// PATCH and DELETE remain unchanged
export async function PATCH(
  req: Request,
  context: { params: Promise< { id: string }> }
) {
  const supabase = await createClient();
  const { id } = await context.params;

  if (!id)
    return NextResponse.json({ error: "Tenant ID required" }, { status: 400 });

  const { data: { user }, error: authError } = await supabase.auth.getUser();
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
  context: { params: Promise <{ id: string }> }
) {
  const supabase = await createClient();
  const { id } = await  context.params;

  if (!id)
    return NextResponse.json({ error: "Tenant ID required" }, { status: 400 });

  const { data: { user }, error: authError } = await supabase.auth.getUser();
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
