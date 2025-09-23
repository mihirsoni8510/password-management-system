import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { randomUUID } from "crypto";

export async function POST(req: Request) {
  const supabase = await createClient({ useServiceRole: true });

  try {
    const { email, role, tenantId, invitedById } = await req.json();

    if (!email || !role || !invitedById) {
      return NextResponse.json(
        { error: "Email, role and invitedById are required" },
        { status: 400 }
      );
    }

    // ✅ Get inviter role directly from DB
    const { data: inviterMember, error: inviterError } = await supabase
      .from("tenant_members")
      .select("role, tenant_id")
      .eq("user_id", invitedById)
      .single();

    if (inviterError || !inviterMember) {
      return NextResponse.json(
        { error: "Inviter not found or invalid" },
        { status: 400 }
      );
    }

    const invitedByRole = inviterMember.role;
    let targetTenantId = tenantId;
    let status: "active" | "pending" = "pending";
    let actualRole: "admin" | "user" = role as "admin" | "user";
    let permission: "view" | "manage" = "view";

    // 🟢 Super admin invites admin → create new tenant + manage permission
    if (invitedByRole === "super_admin" && role === "admin") {
      const newTenantId = randomUUID();
      const { error: tenantError } = await supabase
        .from("tenants")
        .insert([{ id: newTenantId, name: `${email.split("@")[0]}'s Tenant` }]);
      if (tenantError) throw tenantError;
      targetTenantId = newTenantId;
      status = "active";
      permission = "manage";
    }

    // 🟢 Admin invites admin → same tenant, force "view"
    else if (invitedByRole === "admin" && role === "admin") {
      targetTenantId = inviterMember.tenant_id;
      status = "active";
      actualRole = "user"; // still admin role
      permission = "view"; // but only view permission
    }

    // 🟢 Admin invites user → same tenant, "view"
    else if (invitedByRole === "admin" && role === "user") {
      targetTenantId = inviterMember.tenant_id;
      status = "active";
      actualRole = "user";
      permission = "view";
    }

    // 🟢 Other cases → tenantId must exist
    else {
      if (!targetTenantId) {
        return NextResponse.json(
          { error: "TenantId is required for this invitation" },
          { status: 400 }
        );
      }
      permission = role === "admin" ? "manage" : "view";
    }

    // Invite user via Supabase
    const { data: invitedUser, error: inviteError } =
      await supabase.auth.admin.inviteUserByEmail(email, {
        redirectTo: "http://localhost:3000/set-password",
      });

    if (inviteError) throw inviteError;

    const userId = invitedUser?.user?.id || null;

    // ✅ Step 1: Add tenant member
    const { error: insertError } = await supabase
      .from("tenant_members")
      .insert([
        {
          tenant_id: targetTenantId,
          user_id: userId,
          role: actualRole,
          email,
          status,
        },
      ]);

    if (insertError) throw insertError;

    // ✅ Step 2: Fetch all credentials of this tenant
    const { data: credentials, error: credError } = await supabase
      .from("credentials")
      .select("id")
      .eq("project_id", targetTenantId);

    if (credError) throw credError;

    // ✅ Step 3: Add credential permissions (default view)
    if (credentials && credentials.length > 0 && userId) {
      const permissionsData = credentials.map((cred) => ({
        id: randomUUID(),
        credential_id: cred.id,
        user_id: userId,
        permission,
        granted_at: new Date().toISOString(),
      }));

      const { error: permError } = await supabase
        .from("credential_permissions")
        .insert(permissionsData);

      if (permError) throw permError;
    }

    return NextResponse.json({
      success: true,
      message: `Invitation sent to ${email}. Added to tenant ${targetTenantId} as ${actualRole} with ${permission} permission and ${status} status.`,
    });
  } catch (error: unknown) {
    console.error("Invite error:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Something went wrong",
      },
      { status: 500 }
    );
  }
}
