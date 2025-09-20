import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function POST(req: Request) {
  const supabase = await createClient({ useServiceRole: true });

  // Get current authenticated user
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  console.log("Current authenticated user:", user, "Auth error:", authError);

  if (authError || !user) {
    console.log("Unauthorized access attempt");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  console.log("Request body:", body);

  const { name, metadata, adminEmail } = body;

  if (!name) {
    console.log("Tenant name not provided");
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  //Check if current email is assosiated with the tenant
  //get request from "tenants" table

  const { data: existingTenant, error: tenantCheckError } = await supabase
    .from("tenants")
    .select("id, email")
    .eq("email", user.email?.toLowerCase())
    .maybeSingle();

  if (tenantCheckError) {
    console.error("Error checking existing tenant:", tenantCheckError);
    return NextResponse.json(
      { error: tenantCheckError.message },
      { status: 500 }
    );
  }

  if (existingTenant) {
    console.log("User already owns a tenant:", existingTenant);
    return NextResponse.json(
      { error: "User already owns a tenant", tenant: existingTenant },
      { status: 400 }
    );
  }

  // 1️⃣ Create tenant
  console.log("Creating tenant with name:", name, "metadata:", metadata);
  const { data: tenant, error: tenantError } = await supabase
    .from("tenants")
    .insert([{ name, metadata: metadata || {}, email: adminEmail }])
    .select()
    .single();

  if (tenantError) {
    console.error("Tenant insert failed:", tenantError);
    return NextResponse.json({ error: tenantError.message }, { status: 500 });
  }

  if (adminEmail && tenant.id && adminEmail !== user.email) {
    console.log("Processing admin invite for:", adminEmail);

    const { data: invitedUser, error: inviteError } =
      await supabase.auth.admin.inviteUserByEmail(adminEmail, {
        redirectTo: "http://localhost:3000/set-password",
        data: { tenant_id: tenant.id, role: "admin" },
      });

    if (inviteError) console.error("Invite failed:", inviteError);
    console.log("InvitedUser", invitedUser);

    // const { error: insertError, data: inserted } = await supabase
    //   .from("tenant_members")
    //   .insert([
    //     {
    //       tenant_id: tenant.id,
    //       user_id: null,
    //       role: "admin",
    //       status: "pending",
    //       email: adminEmail.toLowerCase(),
    //     },
    //   ]);
    // console.log(inserted, "inserted");
    // if (insertError) {
    //   console.error("Error inserting tenant member:", insertError);
    //   return NextResponse.json({ error: insertError.message }, { status: 500 });
    // }
    console.log("Tenant member inserted successfully");
  } else {
    console.log("No adminEmail provided or same as inviter, skipping invite");
  }

  console.log("Returning created tenant:", tenant);
  return NextResponse.json(tenant);
}
