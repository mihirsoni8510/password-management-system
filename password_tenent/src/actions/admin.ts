"use server";

import { createServerClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function getAdminData() {
  const supabase = await createServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { data: memberships, error: membershipsError } = await supabase
    .from("tenant_members")
    .select("tenant_id, role, user_id")
    .eq("user_id", user.id);

  if (membershipsError) return { error: membershipsError.message };

  const isSuperAdmin = memberships?.some((m) => m.role === "super_admin");

  let tenantsData;
  if (isSuperAdmin) {
    const { data, error } = await supabase
      .from("tenants")
      .select(
        "*, tenant_members(user_id, role), projects(*, credentials(count))"
      );
    if (error) return { error: error.message };
    tenantsData = data;
  } else {
    const { data, error } = await supabase
      .from("tenants")
      .select(
        "*, tenant_members(user_id, role), projects(*, credentials(count))"
      )
      .eq("tenant_members.user_id", user.id);
    if (error) return { error: error.message };
    tenantsData = data;
  }

  const tenants =
    tenantsData?.map((tenant) => ({
      ...tenant,
      role:
        tenant.tenant_members?.find((m) => m.user_id === user.id)?.role || null,
    })) || [];

  const { data: users, error: usersError } = await supabase
    .from("users")
    .select("*, tenant_members(tenant_id, role)");

  if (usersError) return { error: usersError.message };

  return { tenants, users };
}

const result = await getAdminData();
console.log("getAdminData result:", result);

export async function createTenant(data: {
  name: string;
  description?: string;
}) {
  const supabase = await createServerClient();

  const { data: tenant, error } = await supabase
    .from("tenants")
    .insert([data])
    .select()
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/superadmin");
  return { tenant };
}

export async function updateTenant(
  id: string,
  data: { name: string; description?: string }
) {
  const supabase = await createServerClient();

  const { data: tenant, error } = await supabase
    .from("tenants")
    .update(data)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/superadmin");
  return { tenant };
}

export async function deleteTenant(id: string) {
  const supabase = await createServerClient();

  const { error } = await supabase.from("tenants").delete().eq("id", id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/superadmin");
  return { success: true };
}
