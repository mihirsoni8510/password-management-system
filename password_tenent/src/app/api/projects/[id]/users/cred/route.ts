import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { getUserCredentials } from "@/lib/helper/GetUserCredentials";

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
