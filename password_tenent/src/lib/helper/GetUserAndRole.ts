import { SupabaseClient } from "@supabase/supabase-js";

export async function getUserAndRole(supabase: SupabaseClient) {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { user: null, role: null };

  const { data: members, error } = await supabase
    .from("tenant_members")
    .select("role")
    .eq("user_id", user.id);

  if (error || !members) return { user, role: null };

  // If user has multiple roles, prefer super_admin
  const role =
    members
      .find((m) => m.role.toLowerCase() === "super_admin")
      ?.role?.toLowerCase() ||
    members[0]?.role?.toLowerCase() ||
    null;

  return { user, role };
}
