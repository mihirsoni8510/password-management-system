import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: projectId } = await context.params; 
  const supabase = await createClient({ useServiceRole: true });

  if (!projectId) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }

  // 1. Validate project exists + get tenant_id
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("tenant_id")
    .eq("id", projectId)
    .single();

  if (projectError || !project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  // 2. Get only members of this tenant
  const { data: members, error: membersError } = await supabase
    .from("tenant_members")
    .select("user_id, role")
    .eq("tenant_id", project.tenant_id);

  if (membersError || !members) {
    return NextResponse.json([]);
  }

  // 3. Only include non-admin, non-super_admin tenant members
  const filteredMembers = members.filter(
    (m) => m.role !== "admin" && m.role !== "super_admin"
  );

  // 4. Fetch user info for those tenant members
  const users: { id: string; name: string; email: string; role: string }[] = [];

  for (const m of filteredMembers) {
    const { data: user, error: userError } =
      await supabase.auth.admin.getUserById(m.user_id);

    if (!userError && user) {
      users.push({
        id: user.user.id,
        name:
          user.user.user_metadata?.full_name ||
          user.user.user_metadata?.name ||
          user.user.email ||
          "Unknown",
        email: user.user.email || "Unknown",
        role: m.role,
      });
    }
  }

  return NextResponse.json(users);
}
