"use server";

import { createServerClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

// Narrow type for tenant member items used in getAdminData()
type TenantMember = {
  user_id: string | null;
  email: string | null;
  role: string;
  status?: string | null;
};

export async function getAdminData() {
  const supabase = await createServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { data: memberships, error: membershipsError } = await supabase
    .from("tenant_members")
    .select("tenant_id, role, user_id, email, status")
    .eq("user_id", user.id);

  if (membershipsError) return { error: membershipsError.message };

  const isSuperAdmin = memberships?.some((m) => m.role === "super_admin");

  let tenantsData;
  if (isSuperAdmin) {
    const { data, error } = await supabase
      .from("tenants")
      .select(
        "*, tenant_members(user_id, role, email, status), projects(*, credentials(count))"
      );
    if (error) return { error: error.message };
    tenantsData = data;
  } else {
    const { data, error } = await supabase
      .from("tenants")
      .select(
        "*, tenant_members(user_id, role, email, status), projects(*, credentials(count))"
      )
      .eq("tenant_members.user_id", user.id);
    if (error) return { error: error.message };
    tenantsData = data;
  }

  const tenants =
    tenantsData?.map((tenant) => ({
      ...tenant,
      role:
        tenant.tenant_members?.find((m: TenantMember) => m.user_id === user.id)?.role ||
        tenant.tenant_members?.find((m: TenantMember) => m.email === user.email)?.role ||
        null,
    })) || [];

  const { data: users, error: usersError } = await supabase
    .from("users")
    .select("*, tenant_members(tenant_id, role, email, status)");

  if (usersError) return { error: usersError.message };

  return { tenants, users };
}

// ✅ Create tenant + invite admin
export async function createTenantAndInvite(data: {
  name: string;
  inviteEmail?: string;
}) {
  const supabase = await createServerClient();

  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user) return { error: "Not authenticated" };

  const { data: tenant, error } = await supabase
    .from("tenants")
    .insert([
      {
        name: data.name,
        ...(data.inviteEmail ? { email: data.inviteEmail.toLowerCase() } : {}),
      },
    ])
    .single();

  if (error) return { error: error.message };


  revalidatePath("/superadmin");
  return { tenant };
}

// Update tenant
export async function updateTenant(id: string, data: { name: string }) {
  const supabase = await createServerClient();

  const { data: tenant, error } = await supabase
    .from("tenants")
    .update(data)
    .eq("id", id)
    .select()
    .single();

  if (error) return { error: error.message };

  revalidatePath("/superadmin");
  return { tenant };
}

// Delete tenant
export async function deleteTenant(id: string) {
  const supabase = await createServerClient();

  const { error } = await supabase.from("tenants").delete().eq("id", id);

  if (error) return { error: error.message };

  revalidatePath("/superadmin");
  return { success: true };
}

// Promote an admin to super_admin within a tenant (RLS enforced)
export async function promoteToSuperAdmin(tenantId: string, userId: string) {
  const supabase = await createServerClient();

  // Update the member's role to super_admin for the specified tenant
  const { data, error } = await supabase
    .from("tenant_members")
    .update({ role: "super_admin" })
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .select("user_id, role")
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  if (!data) {
    throw new Error("No matching member found or update not permitted by RLS");
  }

  // Revalidate the tenant settings page so UI reflects the change
  revalidatePath(`/dashboard/${tenantId}/settings`);
  return { success: true, member: data };
}

// Demote a super_admin to admin within a tenant (RLS enforced)
export async function demoteToAdmin(tenantId: string, userId: string) {
  const supabase = await createServerClient();

  // Update the member's role to admin for the specified tenant
  const { data, error } = await supabase
    .from("tenant_members")
    .update({ role: "admin" })
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .select("user_id, role")
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  if (!data) {
    throw new Error("No matching member found or update not permitted by RLS");
  }

  // Revalidate the tenant settings page so UI reflects the change
  revalidatePath(`/dashboard/${tenantId}/settings`);
  return { success: true, member: data };
}
