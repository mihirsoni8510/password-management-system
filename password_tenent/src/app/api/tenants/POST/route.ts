import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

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

  // 1️⃣ Create tenant
  const { data: tenant, error: tenantError } = await supabase
    .from("tenants")
    .insert([{ name, metadata: metadata || {} }])
    .select()
    .single();

  if (tenantError) {
    console.error("Tenant insert failed:", tenantError);
    return NextResponse.json({ error: tenantError.message }, { status: 500 });
  }

  // 2️⃣ Invite admin if email provided and not already member of tenant
  if (adminEmail && adminEmail.toLowerCase() !== user.email?.toLowerCase()) {
    // Check if admin user is already member of tenant
    const { data: existingMember, error: memberError } = await supabase
      .from("tenant_members")
      .select("*")
      .eq("tenant_id", tenant.id)
      .eq("email", adminEmail.toLowerCase())
       .maybeSingle();

    if (memberError && memberError.code !== "PGRST116") {
      console.error("Error checking existing tenant member:", memberError);
      return NextResponse.json({ error: memberError.message }, { status: 500 });
    }

    if (existingMember) {
      // Already a member
      return NextResponse.json({ message: "Admin user already a tenant member" });
    }

    // Not a member, send invite or add

    const { data: users, error: listError } = await supabase.auth.admin.listUsers();
    if (listError) console.error("Admin lookup failed:", listError);

    let adminUser = users?.users.find(
      (u) => u.email?.toLowerCase() === adminEmail.toLowerCase()
    );

    if (!adminUser) {
      // First-time invite
      const { data: invitedUser, error: inviteError } = await supabase.auth.admin.inviteUserByEmail(adminEmail, {
        redirectTo: "http://localhost:3000/set-password",
        data: {
          tenant_id: tenant.id,
          role: "admin",
        },
      });

      if (inviteError) console.error("Invite failed:", inviteError);
      else adminUser = invitedUser?.user;
    }

    // 3️⃣ Insert or update tenant member separately
    if (!existingMember) {
      // Insert pending tenant member since not exists
      const { error: insertError } = await supabase.from("tenant_members").insert([
        {
          tenant_id: tenant.id,
          user_id: adminUser?.id || null, // May be null at invite time
          role: "admin",
          status: "pending", // Insert with pending by default
          email: adminEmail.toLowerCase(),
        },
      ]);

      if (insertError) {
        console.error("Error inserting tenant member:", insertError);
        return NextResponse.json({ error: insertError.message }, { status: 500 });
      }
    } else {
      // Update status to active if adminUser exists and status not active yet
      if (adminUser && existingMember.status !== "active") {
        const { error: updateError } = await supabase.from("tenant_members").update({
          status: "active",
          user_id: adminUser.id,
        })
          .eq("tenant_id", tenant.id)
          .eq("email", adminEmail.toLowerCase());

        if (updateError) {
          console.error("Error updating tenant member status:", updateError);
          return NextResponse.json({ error: updateError.message }, { status: 500 });
        }
      }
    }
  }

  return NextResponse.json(tenant);
}
