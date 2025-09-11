import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function GET(req: Request, context: { params: { id: string } }) {
  const supabase = await createClient({ useServiceRole: true });
  const { id: projectId } = await context.params;
  if (!projectId) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("tenant_id")
    .eq("id", projectId)
    .single();

  if (projectError || !project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const { data: members, error: membersError } = await supabase
    .from("tenant_members")
    .select("user_id, role");
  // .eq("tenant_id", project.tenant_id);
  console.log(members, "datadata");
  if (membersError || !members) {
    return NextResponse.json({ users: [] });
  }

  const { data: allUsers, error: usersError } =
    await supabase.auth.admin.listUsers();
  if (usersError) {
    return NextResponse.json({ error: usersError.message }, { status: 500 });
  }

  const userIds = members.map((m) => m.user_id);
  const usersData = allUsers.users.filter((u) => userIds.includes(u.id));
  console.log({ userIds, allUsers: allUsers.users });

  const users = members.map((m) => {
    const u = usersData.find((user) => user.id === m.user_id);
    return {
      id: m.user_id,
      name:
        u?.user_metadata?.full_name ||
        u?.user_metadata?.name ||
        u?.email ||
        "Unknown",
      email: u?.email || "Unknown",
      role: m.role,
    };
  });

  return NextResponse.json(users);
}
