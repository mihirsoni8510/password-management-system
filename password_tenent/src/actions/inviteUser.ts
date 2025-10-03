"use server";

import getAppUrl from "@/lib/helper/GetAppUrl";
import { createAdminClient } from "@/lib/supabase/server";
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
  // Use an admin client without cookies so user session JWT doesn't override the service key.
  const supabase = createAdminClient();

  try {
    if (!email || !role || !invitedById) {
      throw new Error("Email, role and invitedById are required");
    }

    // Get inviter memberships; inviter may belong to multiple tenants
    const { data: inviterMemberships, error: inviterError } = await supabase
      .from("tenant_members")
      .select("role, tenant_id")
      .eq("user_id", invitedById);

    if (inviterError || !inviterMemberships || inviterMemberships.length === 0) {
      throw new Error("Inviter not found or invalid");
    }

    // Determine effective inviter role and default tenant context
    // Prefer super_admin if present in any tenant; otherwise, if inviting within a tenant
    // prefer the membership that matches tenantId when provided; else fall back to first row
    const hasSuperAdmin = inviterMemberships.some((m) => m.role === "super_admin");
    const inviterMemberForTarget = tenantId
      ? inviterMemberships.find((m) => m.tenant_id === tenantId) || inviterMemberships[0]
      : inviterMemberships[0];

    const invitedByRole = hasSuperAdmin ? "super_admin" : inviterMemberForTarget.role;
    let targetTenantId = tenantId;
    let status: "active" | "pending" = "pending";
    let actualRole: "admin" | "user" = role;
    let permission: "view" | "manage" = "view";
    // Normalize email early for consistent usage in all branches
    const emailNormalized = (email || '').trim().toLowerCase();

    // Super admin invites admin:
    // - If inside their own super_admin tenant → create a new tenant
    // - If inside an admin tenant (tenantId provided and inviter is NOT super_admin for that tenant) → use that tenant
    // - If no tenantId provided → create a new tenant
    if (invitedByRole === "super_admin" && role === "admin") {
      const isInContext = typeof tenantId === 'string' && tenantId.length > 0;
      const roleInContext = isInContext ? inviterMemberships.find(m => m.tenant_id === tenantId)?.role : undefined;

      if (!isInContext) {
        // no tenant context → create new tenant
        const newTenantId = randomUUID();
        const { error: tenantError } = await supabase.from("tenants").insert([
          { id: newTenantId, name: `${emailNormalized.split("@")[0]}'s Tenant`, email: emailNormalized },
        ]);
        if (tenantError) throw tenantError;
        targetTenantId = newTenantId;
        status = "pending";
        permission = "manage";
      } else if (roleInContext === "super_admin") {
        // inside super admin's own tenant → create new tenant
        const newTenantId = randomUUID();
        const { error: tenantError } = await supabase.from("tenants").insert([
          { id: newTenantId, name: `${emailNormalized.split("@")[0]}'s Tenant`, email: emailNormalized },
        ]);
        if (tenantError) throw tenantError;
        targetTenantId = newTenantId;
        status = "pending";
        permission = "manage";
      } else {
        // inside another tenant (admin tenant) → add to that tenant
        targetTenantId = tenantId!;
        status = "pending";
        permission = "manage";
      }
    }

    // Admin invites admin
    else if (invitedByRole === "admin" && role === "admin") {
      // If the current tenant has a super_admin member, treat it as the super admin's tenant
      // and create a new tenant for the invited admin instead of adding to the same tenant.
      let isSuperAdminsTenant = false;
      if (tenantId) {
        const { data: superRow, error: superCheckErr } = await supabase
          .from("tenant_members")
          .select("id")
          .eq("tenant_id", tenantId)
          .eq("role", "super_admin")
          .maybeSingle<{ id: string }>();
        if (!superCheckErr && superRow) {
          isSuperAdminsTenant = true;
        }
      }

      if (isSuperAdminsTenant) {
        // create new tenant
        const newTenantId = randomUUID();
        const { error: tenantError } = await supabase.from("tenants").insert([
          { id: newTenantId, name: `${emailNormalized.split("@")[0]}'s Tenant`, email: emailNormalized },
        ]);
        if (tenantError) throw tenantError;
        targetTenantId = newTenantId;
        status = "pending";
        actualRole = "admin";
        permission = "manage";
      } else {
        // same tenant
        targetTenantId = inviterMemberForTarget.tenant_id;
        status = "active";
        actualRole = "admin";
        permission = "manage";
      }
    }

    // Admin invites user → same tenant, view
    else if (invitedByRole === "admin" && role === "user") {
      targetTenantId = inviterMemberForTarget.tenant_id;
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
      await supabase.auth.admin.inviteUserByEmail(emailNormalized, {
        redirectTo: `${appUrl}/set-password`,
        data: { tenant_id: targetTenantId, role: actualRole },
      });

    // If user already exists, do not abort. We'll still create membership with null user_id;
    // the user will get access after they log in and we backfill user_id.
    if (inviteError) {
      type ErrLike = { message?: string; status?: number; statusCode?: number };
      const err = inviteError as unknown as ErrLike;
      const msg = (err.message ?? '').toString() || "invite error";
      const status = typeof err.status === 'number'
        ? err.status
        : (typeof err.statusCode === 'number' ? err.statusCode : undefined);
      const conflict = status === 409 || status === 422 || /already\s*exists|already\s*registered/i.test(msg);
      if (!conflict) {
        // Log and rethrow non-conflict errors
        console.error("inviteUserAction: invite error", inviteError);
        throw inviteError;
      }
    }

    // ✅ Check if tenant member already exists before inserting
    const { data: existingMember, error: checkErr } = await supabase
      .from("tenant_members")
      .select("id")
      .eq("tenant_id", targetTenantId)
      .eq("email", emailNormalized)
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
            email: emailNormalized,
            status: "pending", 
          },
        ]);
      if (insertError) {
        console.error("inviteUserAction: tenant_members insert error", insertError);
        throw insertError;
      }
    }

    // Backfill tenants.email only if currently null
    if (targetTenantId) {
      const { error: tenantUpdateError } = await supabase
        .from('tenants')
        .update({ email: emailNormalized })
        .eq('id', targetTenantId)
        .is('email', null);
      if (tenantUpdateError) {
        // non-fatal, log and continue
        console.error('inviteUserAction: tenants email backfill error', tenantUpdateError);
      }
    }

    // Fetch credentials under projects that belong to the target tenant
    const { data: tenantProjects, error: projectsError } = await supabase
      .from("projects")
      .select("id")
      .eq("tenant_id", targetTenantId);

    if (projectsError) {
      console.error("inviteUserAction: projects select error", projectsError);
      throw projectsError;
    }

    const projectIds = (tenantProjects || []).map((p: { id: string }) => p.id);
    let credentials: { id: string }[] = [];
    if (projectIds.length > 0) {
      const { data: creds, error: credError } = await supabase
        .from("credentials")
        .select("id")
        .in("project_id", projectIds);
      if (credError) {
        console.error("inviteUserAction: credentials select error", credError);
        throw credError;
      }
      credentials = creds || [];
    }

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

      if (permError) {
        console.error("inviteUserAction: credential_permissions insert error", permError);
        throw permError;
      }
    }

    return {
      success: true,
      message: `Invitation sent to ${email}. Added to tenant ${targetTenantId} as ${actualRole} with ${permission} permission and ${status} status.`,
    };
  } catch (error: unknown) {
    console.error("inviteUserAction: uncaught error", error);
    throw new Error(
      error instanceof Error ? error.message : "Something went wrong"
    );
  }
}
