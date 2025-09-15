import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

// 👇 put the helper above your route
import type { SupabaseClient } from "@supabase/supabase-js";

async function getUserCredentials(
  supabase: SupabaseClient,
  userId: string,
  projectId: string
) {
  // 1. Get credential IDs user has permission for
  const { data: permitted, error: permError } = await supabase
    .from("credential_permissions")
    .select("credential_id")
    .eq("user_id", userId);

  if (permError) throw new Error(permError.message);

  const ids = permitted?.map((p) => p.credential_id) ?? [];
  if (!ids.length) return [];

  // 2. Get credentials that belong to the given project
  const { data, error } = await supabase
    .from("credentials")
    .select("*")
    .in("id", ids)
    .eq("project_id", projectId) // 🔹 filter by project_id
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return data;
}

// 👇 main route
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: projectId } = await context.params;

  try {
    const credentials = await getUserCredentials(supabase, user.id, projectId);
    return NextResponse.json(credentials);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
