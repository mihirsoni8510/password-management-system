import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";


export async function GET() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // get all tenants + the logged-in user’s role in each
  const { data, error } = await supabase
    .from("tenants")
    .select(
      `
        id,
        name,
        created_at,
        metadata,
        tenant_members!inner (
          user_id,
          role
        ),
        projects (
          id,
          name
        )
      `
    )
    .eq("tenant_members.user_id", user.id);

  if (error) {
    console.error("Error fetching tenants:", error);
    return NextResponse.json({ error: "Failed to fetch tenants" }, { status: 500 });
  }

  const tenants = data.map((t) => ({
    id: t.id,
    name: t.name,
    metadata: t.metadata,
    created_at: t.created_at,
    role: t.tenant_members?.[0]?.role || null, // ✅ actual role from tenant_members
    projects: t.projects || [],
  }));

  return NextResponse.json(tenants);
}

// export async function POST(req: Request) {
//   const supabase = await createClient({ useServiceRole: true });

//   // Get current authenticated user
//   const {
//     data: { user },
//     error: authError,
//   } = await supabase.auth.getUser();

//   if (authError || !user) {
//     return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
//   }

//   const body = await req.json();
//   const { name, metadata, adminEmail } = body;

//   if (!name) {
//     return NextResponse.json({ error: "Name is required" }, { status: 400 });
//   }

//   // 1️⃣ Create tenant
//   const { data: tenant, error: tenantError } = await supabase
//     .from("tenants")
//     .insert([{ name, metadata: metadata || {} }])
//     .select()
//     .single();

//   if (tenantError) {
//     console.error("Tenant insert failed:", tenantError);
//     return NextResponse.json({ error: tenantError.message }, { status: 500 });
//   }

//   // 2️⃣ Invite admin if email provided
//   if (adminEmail && adminEmail.toLowerCase() !== user.email?.toLowerCase()) {
//     const { data: users, error: listError } =
//       await supabase.auth.admin.listUsers();
//     if (listError) console.error("Admin lookup failed:", listError);

//     let adminUser = users?.users.find(
//       (u) => u.email?.toLowerCase() === adminEmail.toLowerCase()
//     );

//     if (!adminUser) {
//       // First-time invite
//       const { data: invitedUser, error: inviteError } =
//         await supabase.auth.admin.inviteUserByEmail(adminEmail, {
//           redirectTo: "http://localhost:3000/set-password",
//            data: {
//               tenant_id: tenant.id,
//               role: "admin",
//             }
//         });

//       if (inviteError) console.error("Invite failed:", inviteError);
//       else adminUser = invitedUser?.user;
//     } else {
//       // Resend invite if pending
//       const { data: member } = await supabase
//         .from("tenant_members")
//         .select("status")
//         .eq("user_id", adminUser.id)
//         .eq("tenant_id", tenant.id)
//         .single();

//       if (member?.status === "pending") {
//         const { error: resendError } =
//           await supabase.auth.admin.inviteUserByEmail(adminEmail, {
//             redirectTo: "http://localhost:3000/set-password",
//             data: {
//               tenant_id: tenant.id,
//               role: "admin",
//             }
//           });
//         if (resendError) console.error("Resend invite failed:", resendError);
//       }
//     }

//     // 3️⃣ Upsert tenant member
//     const { data: memberData, error: memberError } = await supabase
//       .from("tenant_members")
//       .upsert([
//         {
//           tenant_id: tenant.id,
//           user_id: adminUser?.id || null, // NULL if not created yet
//           role: "admin",
//           status: adminUser ? "active" : "pending",
//           email: adminEmail.toLowerCase(), 
//         },
//       ]);
//   }

//   return NextResponse.json(tenant);
// }

export async function POST(req: Request) {
  const supabase = await createClient({ useServiceRole: true });

  // Get current authenticated user
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { name, metadata, adminEmail } = body;

  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  // 1️⃣ Check if tenant already exists by name
  const { data: existingTenant } = await supabase
    .from("tenants")
    .select("*")
    .eq("name", name)
    .maybeSingle();

  let tenant = existingTenant;

  if (!tenant) {
    // 2️⃣ Create tenant if not found
    const { data: newTenant, error: tenantError } = await supabase
      .from("tenants")
      .insert([{ name, metadata: metadata || {} }])
      .select()
      .single();

    if (tenantError) {
      console.error("Tenant insert failed:", tenantError);
      return NextResponse.json({ error: tenantError.message }, { status: 500 });
    }

    tenant = newTenant;

    // 3️⃣ Ensure super_admin (current user) is added to tenant_members
    await supabase.from("tenant_members").insert([
      {
        tenant_id: tenant.id,
        user_id: user.id,
        role: "super_admin",
        status: "active",
        email: user.email?.toLowerCase(),
      },
    ]);
  }

  // 4️⃣ Invite admin if email provided
  if (adminEmail && adminEmail.toLowerCase() !== user.email?.toLowerCase()) {
    const { data: users, error: listError } =
      await supabase.auth.admin.listUsers();
    if (listError) console.error("Admin lookup failed:", listError);

    let adminUser = users?.users.find(
      (u) => u.email?.toLowerCase() === adminEmail.toLowerCase()
    );

    if (!adminUser) {
      // First-time invite
      const { data: invitedUser, error: inviteError } =
        await supabase.auth.admin.inviteUserByEmail(adminEmail, {
          redirectTo: "http://localhost:3000/set-password",
          data: {
            tenant_id: tenant.id,
            role: "admin",
          },
        });

      if (inviteError) console.error("Invite failed:", inviteError);
      else adminUser = invitedUser?.user;
    } else {
      // Resend invite if pending
      const { data: member } = await supabase
        .from("tenant_members")
        .select("status")
        .eq("user_id", adminUser.id)
        .eq("tenant_id", tenant.id)
        .single();

      if (member?.status === "pending") {
        const { error: resendError } =
          await supabase.auth.admin.inviteUserByEmail(adminEmail, {
            redirectTo: "http://localhost:3000/set-password",
            data: {
              tenant_id: tenant.id,
              role: "admin",
            },
          });
        if (resendError) console.error("Resend invite failed:", resendError);
      }
    }

    // 5️⃣ Upsert tenant member
    const { data: memberData, error: memberError } = await supabase
      .from("tenant_members")
      .upsert([
        {
          tenant_id: tenant.id,
          user_id: adminUser?.id || null,
          role: "admin",
          status: adminUser ? "active" : "pending",
          email: adminEmail.toLowerCase(),
        },
      ]);
  }

  return NextResponse.json(tenant);
}
