import { NextRequest, NextResponse } from "next/server";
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

  const { data: member } = await supabase
    .from("tenant_members")
    .select("role")
    .eq("user_id", user.id)
    .single();

  const role = member?.role?.toLowerCase() || null;
  return { user, role };
}

// Authorization middleware
export async function authorizeUser() {
  const supabase = await createSupabaseClient();
  const { user, role } = await getUserAndRole(supabase);

  if (!user || (role !== "super_admin" && role !== "admin")) {
    return { authorized: false, supabase };
  }
  return { authorized: true, supabase };
}

// ✅ GET all projects
export async function GET(request: NextRequest) {
  const { authorized, supabase } = await authorizeUser();
  if (!authorized) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data, error } = await supabase
    .from("projects")
    .select("id, tenant_id, name, metadata, start_date, client_name");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json(data ?? []);
}

// ✅ POST create project
export async function POST(request: NextRequest) {
  const { authorized, supabase } = await authorizeUser();
  if (!authorized) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { tenant_id, name, start_date, client_name } = await request.json();

  const { data: project, error } = await supabase
    .from("projects")
    .insert([{ tenant_id, name, start_date, client_name }])
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json(project);
}
