// import { NextResponse } from "next/server";
// import { createClient } from "@/utils/supabase/server";

// export async function GET() {
//   const supabase = await createClient();
//   const {
//     data: { user },
//     error: authError,
//   } = await supabase.auth.getUser();

//   if (authError || !user)
//     return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

//   // 1. Find roles
//   const { data: rolesData } = await supabase
//     .from("tenant_members")
//     .select("role")
//     .eq("user_id", user.id);

//   const roles = rolesData?.map((r) => r.role) || [];
//   const isSuperAdmin = roles.includes("super_admin");

//   let query = supabase.from("tenants").select(`
//     id,
//     name,
//     metadata,
//     created_at,
//     tenant_members (role),
//     projects (id, name, created_at)
//   `);

//   // 2. Apply filter only if NOT super_admin
//   if (!isSuperAdmin) {
//     query = query.eq("tenant_members.user_id", user.id);
//   }

//   const { data, error } = await query;
//   if (error)
//     return NextResponse.json({ error: error.message }, { status: 500 });

//   const tenants = data.map((t) => ({
//     id: t.id,
//     name: t.name,
//     metadata: t.metadata,
//     created_at: t.created_at,
//     role: t.tenant_members[0]?.role ?? (isSuperAdmin ? "super_admin" : null),
//     projects: t.projects || [],
//   }));

//   return NextResponse.json(tenants);
// }

// export async function POST(req: Request) {
//   const supabase = await createClient();
//   const {
//     data: { user },
//     error: authError,
//   } = await supabase.auth.getUser();

//   if (authError || !user)
//     return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

//   const body = await req.json();
//   const { name, metadata } = body;

//   if (!name)
//     return NextResponse.json({ error: "Name is required" }, { status: 400 });

//   const { data: tenant, error } = await supabase
//     .from("tenants")
//     .insert([{ name, metadata: metadata || {} }])
//     .select()
//     .single();

//   if (error) {
//     console.error("Tenant insert failed:", error);
//     return NextResponse.json({ error: error.message }, { status: 500 });
//   }

//   const { error: memberError } = await supabase
//     .from("tenant_members")
//     .insert([{ tenant_id: tenant.id, user_id: user.id, role: "super_admin" }]);

//   if (memberError) {
//     console.error("Tenant member insert failed:", memberError);
//     return NextResponse.json({ error: memberError.message }, { status: 500 });
//   }

//   return NextResponse.json(tenant);
// }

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

  const { data: rolesData } = await supabase
    .from("tenant_members")
    .select("role")
    .eq("user_id", user.id);

  const roles = rolesData?.map((r) => r.role) || [];
  const isSuperAdmin = roles.includes("super_admin");

  let query = supabase.from("tenants").select(`
    id,
    name,
    metadata,
    created_at,
    tenant_members (role),
    projects (id, name, created_at)
  `);

  if (!isSuperAdmin) {
    query = query.eq("tenant_members.user_id", user.id);
  }

  const { data, error } = await query;
  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 });

  const tenants = data.map((t) => ({
    id: t.id,
    name: t.name,
    metadata: t.metadata,
    created_at: t.created_at,
    role: t.tenant_members[0]?.role ?? (isSuperAdmin ? "super_admin" : null),
    projects: t.projects || [],
  }));

  return NextResponse.json(tenants);
}

// export async function POST(req: Request) {
//   const supabase = await createClient({ useServiceRole: true }); // ✅ Need service role to list users
//   const {
//     data: { user },
//     error: authError,
//   } = await supabase.auth.getUser();

//   if (authError || !user)
//     return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

//   const body = await req.json();
//   const { name, metadata, adminEmail } = body;

//   if (!name)
//     return NextResponse.json({ error: "Name is required" }, { status: 400 });

//   // 1. Create tenant
//   const { data: tenant, error } = await supabase
//     .from("tenants")
//     .insert([{ name, metadata: metadata || {} }])
//     .select()
//     .single();

//   if (error) {
//     console.error("Tenant insert failed:", error);
//     return NextResponse.json({ error: error.message }, { status: 500 });
//   }

//   // 2. Add super_admin (current user)
//   await supabase.from("tenant_members").insert([
//     { tenant_id: tenant.id, user_id: user.id, role: "admin" },
//   ]);

//   // 3. If adminEmail provided → assign as admin
//   if (adminEmail) {
//     const { data: users, error: listError } =
//       await supabase.auth.admin.listUsers();

//     if (listError) {
//       console.error("Admin lookup failed:", listError);
//     } else {
//       const adminUser = users.users.find((u) => u.email === adminEmail);

//       if (adminUser) {
//         await supabase.from("tenant_members").insert([
//           { tenant_id: tenant.id, user_id: adminUser.id, role: "admin" },
//         ]);
//       } else {
//         console.warn(`Admin user with email ${adminEmail} not found`);
//       }
//     }
//   }

//   return NextResponse.json(tenant);
// }

export async function POST(req: Request) {
  const supabase = await createClient({ useServiceRole: true }); // ✅ Need service role to list users
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { name, metadata, adminEmail } = body;

  if (!name)
    return NextResponse.json({ error: "Name is required" }, { status: 400 });

  // 1. Create tenant
  const { data: tenant, error } = await supabase
    .from("tenants")
    .insert([{ name, metadata: metadata || {} }])
    .select()
    .single();

  if (error) {
    console.error("Tenant insert failed:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // 2. Add creator as admin
  await supabase.from("tenant_members").insert([
    { tenant_id: tenant.id, user_id: user.id, role: "admin" },
  ]);

  // 3. If adminEmail provided and is different from creator email → assign as admin
  if (adminEmail && adminEmail.toLowerCase() !== user.email?.toLowerCase()) {
    const { data: users, error: listError } = await supabase.auth.admin.listUsers();

    if (listError) {
      console.error("Admin lookup failed:", listError);
    } else {
      const adminUser = users.users.find((u) => u.email?.toLowerCase() === adminEmail.toLowerCase());

      if (adminUser) {
        await supabase.from("tenant_members").insert([
          { tenant_id: tenant.id, user_id: adminUser.id, role: "admin" },
        ]);
      } else {
        console.warn(`Admin user with email ${adminEmail} not found`);
      }
    }
  }

  return NextResponse.json(tenant);
}
