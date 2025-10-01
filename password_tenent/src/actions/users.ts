"use server";

import { createServerClient } from "@/lib/supabase/server";
import getAppUrl from "@/lib/helper/GetAppUrl";
import { revalidatePath } from "next/cache";

type User = {
  id: string;
  email: string;
  full_name?: string;
  created_at?: string;
  updated_at?: string;
};

// List users for a given project's tenant
export async function getProjectUsers(projectId: string) {
  try {
    // Use service role for read-only aggregation so RLS doesn't hide tenant members
    const supabase = await createServerClient({ useServiceRole: true });

    // 1) Find tenant for the project
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('id, tenant_id')
      .eq('id', projectId)
      .single();

    if (projectError || !project) {
      console.error('getProjectUsers: project lookup failed', projectError?.message);
      return [] as Array<{ id: string; name: string; email: string }>;
    }

    // 2) Get tenant members with a real user_id
    const { data: members, error: membersError } = await supabase
      .from('tenant_members')
      .select('user_id, email, status, role')
      .eq('tenant_id', project.tenant_id);

    if (membersError) {
      console.error('getProjectUsers: members query failed', membersError.message);
      return [] as Array<{ id: string; name: string; email: string }>;
    }

    type MemberRow = { user_id: string | null; email: string | null; status?: string | null; role?: string | null };
    const memberRows: MemberRow[] = (members || []) as unknown as MemberRow[];

    // keep only non-admin users with a real user_id
    const filteredMembers = memberRows.filter(m => (m.role ?? '').toLowerCase() !== 'admin' && (m.role ?? '').toLowerCase() !== 'super_admin');

    const userIds = filteredMembers
      .map(m => m.user_id)
      .filter((id): id is string => !!id);

    if (userIds.length === 0) return [] as Array<{ id: string; name: string; email: string }>;

    // 3) Fetch auth users for these IDs via Admin API (no profiles table required)
    // Fallback to tenant_members.email if auth lookup fails
    // Build a quick lookup for member email by user_id
    const memberEmailByUserId = new Map<string, string | null>(
      filteredMembers
        .filter(m => !!m.user_id)
        .map(m => [m.user_id as string, m.email])
    );

    // 4) Map to simple shape expected by UI
    const users = await Promise.all(
      userIds.map(async (id): Promise<{ id: string; name: string; email: string }> => {
        try {
          const { data, error } = await supabase.auth.admin.getUserById(id);
          if (!error && data?.user) {
            const u = data.user;
            const fullName = (u.user_metadata?.full_name as string) || (u.user_metadata?.name as string) || '';
            return {
              id,
              name: fullName,
              email: (u.email as string) || memberEmailByUserId.get(id) || '',
            };
          }
        } catch (_e) {
          // ignore and fallback below
        }
        return {
          id,
          name: '',
          email: memberEmailByUserId.get(id) || '',
        };
      })
    );

    // Remove duplicates while preserving order
    const deduped = users.filter((u, idx, arr) => arr.findIndex(x => x.id === u.id) === idx);
    return deduped as Array<{ id: string; name: string; email: string }>;
  } catch (e) {
    console.error('getProjectUsers: unexpected error', e);
    return [] as Array<{ id: string; name: string; email: string }>;
  }
}

// Invite a user via Supabase built-in function + track in tenant_members
export async function inviteUserByEmail(args: {
  email: string;
  tenantId: string;
  role: string;
}) {
  // Service-role client to send admin invite and write membership
  const supabaseAdmin = await createServerClient({ useServiceRole: true });

  const appUrl = getAppUrl();

  // 1. Send invite email via Supabase Admin API
  const { data, error } = await supabaseAdmin.auth.admin.inviteUserByEmail(
    args.email,
    {
      redirectTo: `${appUrl}/set-password`,
      data: { tenant_id: args.tenantId, role: args.role },
    }
  );

  if (error) {
    throw new Error(error.message);
  }

  const invitedUser = data?.user;

  // 2. Store in tenant_members as pending, but avoid duplicates
  //    Dedupe key: (tenant_id, email_lowercase, role)
  const emailLower = args.email.toLowerCase();
  const { data: existingMember, error: checkErr } = await supabaseAdmin
    .from("tenant_members")
    .select("id")
    .eq("tenant_id", args.tenantId)
    .eq("email", emailLower)
    .eq("role", args.role)
    .maybeSingle();

  if (checkErr && checkErr.code !== "PGRST116") {
    throw new Error(checkErr.message);
  }

  if (!existingMember) {
    const { error: memberError } = await supabaseAdmin
      .from("tenant_members")
      .insert({
        tenant_id: args.tenantId,
        user_id: null, // always null until user sets password / logs in
        email: emailLower,
        role: args.role,
        status: "pending", // explicitly pending on invite
      });

    if (memberError) {
      throw new Error(memberError.message);
    }
  }

  // 3. Ensure tenants.email is populated (only if currently null)
  const { error: tenantUpdateError } = await supabaseAdmin
    .from("tenants")
    .update({ email: emailLower })
    .eq("id", args.tenantId)
    .is("email", null);

  if (tenantUpdateError) {
    // Non-fatal: keep going but log so it can be observed server-side
    console.error("Failed to backfill tenants.email:", tenantUpdateError.message);
  }

  revalidatePath(`/dashboard/${args.tenantId}/settings`);
  return { success: true, invitedUser };
}




// Convenience wrapper to match client hook expectations
// Returns tenant_id so the client can invalidate `['tenants', tenant_id, 'invitations']`
export async function inviteUser(args: {
  email: string;
  tenantId: string;
  role: string;
}) {
  const res = await inviteUserByEmail(args);
  return { ...res, tenant_id: args.tenantId };
}

// List pending invitations for a tenant
export async function getInvitations(tenantId: string) {
  const supabase = await createServerClient();

  const { data, error } = await supabase
    .from("tenant_members")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("status", "pending");

  if (error) {
    throw new Error(error.message);
  }

  return data || [];
}

// Naming alias to match hook usage
export async function deleteInvitation(id: string, tenantId: string) {
  return deleteTenantMember(id, tenantId);
}

// Remove a member (or cancel pending invite)
export async function deleteTenantMember(id: string, tenantId: string) {
  const supabase = await createServerClient();

  const { error } = await supabase.from("tenant_members").delete().eq("id", id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath(`/dashboard/${tenantId}/settings`);
}

// Get current authenticated user + profile
export async function getCurrentUser() {
  const supabase = await createServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    throw new Error(error.message);
  }

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return { ...user, ...profile };
}

// Update user profile (stored in profiles table)
export async function updateUserProfile(userId: string, updates: Partial<User>) {
  const supabase = await createServerClient();

  const { data, error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", userId)
    .select()
    .single();

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/dashboard/profile");
  return data;
}
