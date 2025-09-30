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
    const supabase = await createServerClient();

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
      .select('user_id, email, status')
      .eq('tenant_id', project.tenant_id);

    if (membersError) {
      console.error('getProjectUsers: members query failed', membersError.message);
      return [] as Array<{ id: string; name: string; email: string }>;
    }

    const userIds = (members || [])
      .map(m => (m as any).user_id as string | null)
      .filter((id): id is string => !!id);

    if (userIds.length === 0) return [] as Array<{ id: string; name: string; email: string }>;

    // 3) Fetch profiles for these users
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id, email, full_name')
      .in('id', userIds);

    if (profilesError) {
      console.error('getProjectUsers: profiles query failed', profilesError.message);
      return [] as Array<{ id: string; name: string; email: string }>;
    }

    const profilesById = new Map((profiles || []).map(p => [p.id, p] as const));

    // 4) Map to simple shape expected by UI
    const users = userIds
      .map(id => {
        const p = profilesById.get(id);
        return {
          id,
          name: (p?.full_name as string) || '',
          email: (p?.email as string) || '',
        };
      })
      // Remove any duplicates while preserving order
      .filter((u, idx, arr) => arr.findIndex(x => x.id === u.id) === idx);

    return users as Array<{ id: string; name: string; email: string }>;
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
