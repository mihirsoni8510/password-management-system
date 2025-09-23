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

  // Get roles of current user from tenant_members for any tenant
  const { data: roles, error: rolesError } = await supabase
    .from("tenant_members")
    .select("role")
    .eq("user_id", user.id);
    
  if (rolesError) {
    console.error("Failed to fetch roles:", rolesError);
    return NextResponse.json(
      { error: "Failed to fetch roles" },
      { status: 500 }
    );
  }

  const isSuperAdmin = roles.some((r) => r.role === "super_admin");

  let query = supabase.from("tenants").select(`
      id,
      name,
      created_at,
      metadata,
      tenant_members (
        user_id,
        role
      ),
      projects (
        id,
        name
      )
    `);

  if (!isSuperAdmin) {
    // For regular users, filter to only tenants associated with them
    query = query.eq("tenant_members.user_id", user.id);
  }

  const { data, error } = await query;

  if (error) {
    console.error("Error fetching tenants:", error);
    return NextResponse.json(
      { error: "Failed to fetch tenants" },
      { status: 500 }
    );
  }

  const tenants = data.map((t) => ({
    id: t.id,
    name: t.name,
    metadata: t.metadata,
    created_at: t.created_at,
    role: t.tenant_members?.[0]?.role || null,
    projects: t.projects || [],
  }));

  return NextResponse.json(tenants);
}
