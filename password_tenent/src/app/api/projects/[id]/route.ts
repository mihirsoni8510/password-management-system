import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SupabaseClient } from "@supabase/supabase-js";

// 🔹 Same helpers you already have
async function createSupabaseClient() {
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

async function getUserAndRole(supabase: SupabaseClient) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { user: null, role: null };

  const { data: member } = await supabase
    .from("tenant_members")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  return { user, role: member?.role?.toLowerCase() || null };
}

async function authorizeUser() {
  const supabase = await createSupabaseClient();
  const { user, role } = await getUserAndRole(supabase);
  if (!user) return { authorized: false, supabase };
  return { authorized: true, role, supabase };
}

// 🔹 GET a single project by ID
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { authorized, supabase } = await authorizeUser();
  if (!authorized) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } =await  context.params;

  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("id", id)
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json(data);
}
