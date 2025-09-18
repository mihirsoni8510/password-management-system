import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SupabaseClient } from "@supabase/supabase-js";

// Helper: create Supabase client with cookies
export async function createSupabaseClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get: (name: string) => cookieStore.get(name)?.value,
        set: () => {},
        remove: () => {},
      },
    }
  );
}

export async function getUserAndRole(supabase: SupabaseClient) {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { user: null, role: null };

  const { data: members, error } = await supabase
    .from("tenant_members")
    .select("role")
    .eq("user_id", user.id);

  if (error || !members) return { user, role: null };

  // If user has multiple roles, prefer super_admin
  const role =
    members
      .find((m) => m.role.toLowerCase() === "super_admin")
      ?.role?.toLowerCase() ||
    members[0]?.role?.toLowerCase() ||
    null;

  return { user, role };
}

export async function authorizeUser() {
  const supabase = await createSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { authorized: false, supabase };

  return { authorized: true, supabase }; // trust RLS to enforce role checks
}

// GET project details
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createSupabaseClient();
  const { user, role } = await getUserAndRole(supabase);

  if (!user) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const { data, error } = await supabase
    .from("projects")
    .select("id, tenant_id, name, metadata, start_date, client_name")
    .eq("id", id)
    .single();

  if (error)
    return NextResponse.json({ error: error.message }, { status: 400 });
  if (!data)
    return NextResponse.json({ error: "Project not found" }, { status: 404 });

  return NextResponse.json(data);
}

// POST create project
export async function POST(req: Request) {
  const { authorized, supabase } = await authorizeUser();
  if (!authorized)
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { tenant_id, name, start_date, client_name } = await req.json();

  const insertTenantId = tenant_id || null;

  const { data: project, error } = await supabase
    .from("projects")
    .insert([{ tenant_id: insertTenantId, name, start_date, client_name }])
    .select()
    .single();

  if (error)
    return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json(project);
}

// PATCH update project
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { authorized, supabase } = await authorizeUser();
  if (!authorized)
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { name, start_date, client_name } = await req.json();
  const { id } = await params;

  const { data, error } = await supabase
    .from("projects")
    .update({ name, start_date, client_name })
    .eq("id", id)
    .select()
    .maybeSingle();

  if (error)
    return NextResponse.json({ error: error.message }, { status: 400 });
  if (!data)
    return NextResponse.json({ error: "Project not found" }, { status: 404 });

  return NextResponse.json(data);
}

// DELETE project
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { authorized, supabase } = await authorizeUser();
  if (!authorized) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ success: true });
}
