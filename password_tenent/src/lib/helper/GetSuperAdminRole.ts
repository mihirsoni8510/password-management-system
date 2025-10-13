import { SupabaseClient } from "@supabase/supabase-js";

export async function isSuperAdmin(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("tenant_members")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "super_admin")
    .maybeSingle();

  return !error && data != null;
}
