import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";


export async function GET() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // get all tenants + the logged-in user’s role in each
  const { data, error } = await supabase
    .from("tenants")
    .select(
      `
        id,
        name,
        created_at,
        metadata,
        tenant_members!inner (
          user_id,
          role
        ),
        projects (
          id,
          name
        )
      `
    )
    .eq("tenant_members.user_id", user.id);

  if (error) {
    console.error("Error fetching tenants:", error);
    return NextResponse.json({ error: "Failed to fetch tenants" }, { status: 500 });
  }

  const tenants = data.map((t) => ({
    id: t.id,
    name: t.name,
    metadata: t.metadata,
    created_at: t.created_at,
    role: t.tenant_members?.[0]?.role || null, // ✅ actual role from tenant_members
    projects: t.projects || [],
  }));

  return NextResponse.json(tenants);
}