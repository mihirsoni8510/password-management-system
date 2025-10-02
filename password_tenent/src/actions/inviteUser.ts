"use server";

import getAppUrl from "@/lib/helper/GetAppUrl";
import { createClient } from "@/utils/supabase/server";
import { randomUUID } from "crypto";

export async function inviteUserAction({
  email,
  role,
  tenantId,
  invitedById,
}: {
  email: string;
  role: "admin" | "user";
  tenantId?: string;
  invitedById: string;
}) {
  const supabase = await createClient({ useServiceRole: true });

  try {
    if (!email || !role || !invitedById) {
      throw new Error("Email, role and invitedById are required");
    }

    // Get inviter role directly from DB
    const { data: inviterMember, error: inviterError } = await supabase
      .from("tenant_members")
      .select("role, tenant_id")
      .eq("user_id", invitedById)
      .single();

    if (inviterError || !inviterMember) {
      throw new Error("Inviter not found or invalid");
    }

    const invitedByRole = inviterMember.role;
    let targetTenantId = tenantId;
    let status: "active" | "pending" = "pending";
    let actualRole: "admin" | "user" = role;
    let permission: "view" | "manage" = "view";

    // Super admin invites admin
    // If a tenantId is provided (e.g., super admin is inside a specific tenant),
    // grant access to that tenant instead of creating a new one.
    // Otherwise, create a new tenant as a fallback.
    if (invitedByRole === "super_admin" && role === "admin") {
      if (tenantId) {
        targetTenantId = tenantId;
        status = "pending"; // keep pending until password set / first login
        permission = "manage";
      } else {
        const newTenantId = randomUUID();
        const { error: tenantError } = await supabase.from("tenants").insert([
          {
            id: newTenantId,
            name: `${email.split("@")[0]}'s Tenant`,
          },
        ]);
        if (tenantError) throw tenantError;
        targetTenantId = newTenantId;
        status = "pending";
        permission = "manage";
      }
    }

    // Admin invites admin → same tenant, manage
    else if (invitedByRole === "admin" && role === "admin") {
      targetTenantId = inviterMember.tenant_id;
      status = "active";
      actualRole = "admin";
      permission = "manage";
    }

    // Admin invites user → same tenant, view
    else if (invitedByRole === "admin" && role === "user") {
      targetTenantId = inviterMember.tenant_id;
      status = "active";
      actualRole = "user";
      permission = "view";
    }

    // Other cases → tenantId must exist
    else {
      if (!targetTenantId) {
        throw new Error("TenantId is required for this invitation");
      }
      permission = role === "admin" ? "manage" : "view";
    }

    // ✅ Use only NEXT_PUBLIC_APP_URL
    const appUrl = getAppUrl();

    // Invite user via Supabase Auth
    const { data: invitedUser, error: inviteError } =
      await supabase.auth.admin.inviteUserByEmail(email, {
        redirectTo: `${appUrl}/set-password`,
        data: { tenant_id: targetTenantId, role: actualRole },
      });

    if (inviteError) throw inviteError;

    // ✅ Check if tenant member already exists before inserting
    const { data: existingMember, error: checkErr } = await supabase
      .from("tenant_members")
      .select("id")
      .eq("tenant_id", targetTenantId)
      .eq("email", email.toLowerCase())
      .eq("role", actualRole)
      .maybeSingle();

    if (checkErr && checkErr.code !== "PGRST116") {
      throw checkErr;
    }

    if (!existingMember) {
      const { error: insertError } = await supabase
        .from("tenant_members")
        .insert([
          {
            tenant_id: targetTenantId,
            user_id: null,
            role: actualRole,
            email: email.toLowerCase(),
            status: "pending", 
          },
        ]);
      if (insertError) throw insertError;
    }

    // Fetch tenant credentials
    const { data: credentials, error: credError } = await supabase
      .from("credentials")
      .select("id")
      .eq("project_id", targetTenantId);

    if (credError) throw credError;

    // Add credential permissions if user_id exists
    if (credentials && credentials.length > 0 && invitedUser?.user?.id) {
      const userId = invitedUser.user.id;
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

    return {
      success: true,
      message: `Invitation sent to ${email}. Added to tenant ${targetTenantId} as ${actualRole} with ${permission} permission and ${status} status.`,
    };
  } catch (error: unknown) {
    throw new Error(
      error instanceof Error ? error.message : "Something went wrong"
    );
  }
}
