import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set(name: string, value: string, options: any) {
          try {
            cookieStore.set({ name, value, ...options });
          } catch {
            // ignore in API routes
          }
        },
        remove(name: string, options: any) {
          try {
            cookieStore.set({ name, value: "", ...options });
          } catch {
            // ignore in API routes
          }
        },
      },
    }
  );
}

export async function GET() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("tenant_members")
    .select(
      `
    tenant_id,
    tenants (*)
  `
    )
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const tenants = data?.map((tm) => tm.tenants) ?? [];

  return NextResponse.json(tenants);
}

// export async function POST(req: Request) {
//   const supabase =await  createClient();

//   const {
//     data: { user },
//     error: authError,
//   } = await supabase.auth.getUser();

//   if (authError || !user) {
//     return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
//   }

//   const body = await req.json();
//   if (!body?.name) {
//     return NextResponse.json({ error: "Tenant name required" }, { status: 400 });
//   }

//   // Create tenant
//   const { data: tenant, error: tenantError } = await supabase
//     .from("tenants")
//     .insert({ name: body.name })
//     .select()
//     .single();

//   if (tenantError) {
//     return NextResponse.json({ error: tenantError.message }, { status: 400 });
//   }

//   // Add current user as super_admin
//   const { data: membership, error: memberError } = await supabase
//     .from("tenant_members")
//     .insert([
//       { tenant_id: tenant.id, user_id: user.id, role: "super_admin" },
//     ])
//     .select()
//     .single();

//   if (memberError) {
//     return NextResponse.json({ error: memberError.message }, { status: 400 });
//   }

//   return NextResponse.json({ tenant, membership });
// }

export async function POST(req: Request) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Check user's role (must be super_admin or manager)
  const { data: membership, error: membershipError } = await supabase
    .from("tenant_members")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError || !membership) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }

  if (!["super_admin", "manager"].includes(membership.role)) {
    return NextResponse.json(
      { error: "Only super_admin or manager can create tenants" },
      { status: 403 }
    );
  }

  // Validate request body
  const body = await req.json();
  if (!body?.name) {
    return NextResponse.json(
      { error: "Tenant name required" },
      { status: 400 }
    );
  }

  // Create tenant
  const { data: tenant, error: tenantError } = await supabase
    .from("tenants")
    .insert({ name: body.name })
    .select()
    .single();

  if (tenantError) {
    return NextResponse.json({ error: tenantError.message }, { status: 400 });
  }

  // Add current user as super_admin automatically
  await supabase
    .from("tenant_members")
    .insert([{ tenant_id: tenant.id, user_id: user.id, role: "super_admin" }]);

  return NextResponse.json({ tenant });
}
