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

    // Normalize email early for consistent usage
    const emailNormalized = (email || '').trim().toLowerCase();

    // Get inviter to verify permissions
    const { data: inviterMemberships, error: inviterError } = await supabase
      .from("tenant_members")
      .select("role, tenant_id")
      .eq("user_id", invitedById);

    if (inviterError || !inviterMemberships || inviterMemberships.length === 0) {
      throw new Error("Inviter not found or invalid");
    }

    // Check if inviter has admin or super_admin role
    const hasSuperAdmin = inviterMemberships.some((m) => m.role === "super_admin");
    const hasAdmin = inviterMemberships.some((m) => m.role === "admin");
    
    if (!hasSuperAdmin && !hasAdmin) {
      throw new Error("Only admins and super admins can invite users");
    }

    // Use app URL for redirect
    const appUrl = getAppUrl();

    // Invite user via Supabase Auth - this creates the user in auth.users but NOT in tenant_members
    const { data: invitedUser, error: inviteError } =
      await supabase.auth.admin.inviteUserByEmail(emailNormalized, {
        redirectTo: `${appUrl}/set-password`,
        data: { 
          // Don't set tenant_id in metadata since we're not adding to tenant yet
          invited_by: invitedById,
          invited_role: role 
        },
      });

    if (inviteError) {
      type ErrLike = { message?: string; status?: number; statusCode?: number };
      const err = inviteError as unknown as ErrLike;
      const msg = (err.message ?? '').toString() || "invite error";
      const status = typeof err.status === 'number'
        ? err.status
        : (typeof err.statusCode === 'number' ? err.statusCode : undefined);
      const conflict = status === 409 || status === 422 || /already\s*exists|already\s*registered/i.test(msg);
      if (!conflict) {
        console.error("inviteUserAction: invite error", inviteError);
        throw inviteError;
      }
    }

    return {
      success: true,
      message: `Invitation sent to ${email}. User will be created as authenticated user. You can assign them to tenants later through the assign role functionality.`,
    };
  } catch (error: unknown) {
    console.error("inviteUserAction: uncaught error", error);
    throw new Error(
      error instanceof Error ? error.message : "Something went wrong"
    );
  }
}
