// import { NextResponse } from "next/server";
// import { createClient } from "@/utils/supabase/server";

// export async function GET(req: Request, context: { params: { id: string } }) {
//   const supabase = await createClient({ useServiceRole: true });
//   const { id: projectId } = await context.params;

//   if (!projectId) {
//     return NextResponse.json({ error: "Project ID required" }, { status: 400 });
//   }

//   // Validate project exists + get tenant_id
//   const { data: project, error: projectError } = await supabase
//     .from("projects")
//     .select("tenant_id")
//     .eq("id", projectId)
//     .single();

//   if (projectError || !project) {
//     return NextResponse.json({ error: "Project not found" }, { status: 404 });
//   }

//   // Fetch all users from Supabase Auth
//   const { data: allUsers, error: usersError } =
//     await supabase.auth.admin.listUsers();
//   if (usersError) {
//     return NextResponse.json({ error: usersError.message }, { status: 500 });
//   }

//   // Fetch the role for each user in this tenant
//   const { data: members, error: membersError } = await supabase
//     .from("tenant_members")
//     .select("user_id, role")
//     .eq("tenant_id", project.tenant_id);

//   // If tenant_members is empty, return no users
//   if (membersError || !members) {
//     return NextResponse.json([]);
//   }

//   // Build a map of user_id -> role for this tenant
//   const userRoles: Record<string, string> = {};
//   members.forEach((m) => {
//     userRoles[m.user_id] = m.role;
//   });

//   // Filter out users with role 'admin' or 'super_admin'
//   const users = allUsers.users
//     .filter((u) => {
//       const role = userRoles[u.id];
//       return role !== "admin" && role !== "super_admin";
//     })
//     .map((u) => ({
//       id: u.id,
//       name:
//         u.user_metadata?.full_name ||
//         u.user_metadata?.name ||
//         u.email ||
//         "Unknown",
//       email: u.email || "Unknown",
//       // Optionally return their role, or omit
//       role: userRoles[u.id] || "",
//     }));

//   return NextResponse.json(users);
// }
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: projectId } = await context.params; // ✅ await params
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
