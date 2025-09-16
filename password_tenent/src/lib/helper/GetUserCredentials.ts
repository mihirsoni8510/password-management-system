import { SupabaseClient } from "@supabase/supabase-js";


export async function getUserCredentials(supabase: SupabaseClient, userId: string) {
  const { data: permitted, error: permError } = await supabase
    .from("credential_permissions")
    .select("credential_id")
    .eq("user_id", userId);

  if (permError) throw new Error(permError.message);

  const ids = permitted?.map(p => p.credential_id) ?? [];
  if (!ids.length) return [];

  const { data, error } = await supabase
    .from("credentials")
    .select("*")
    .in("id", ids)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return data;
}
