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


import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function GET(
  req: Request,
  context: { params: { id: string } }
) {
  try {
    const supabase = await createClient({ useServiceRole: true });
    const { id: projectId } = context.params;

    if (!projectId) {
      return NextResponse.json({ error: "Project ID required" }, { status: 400 });
    }

    // Validate project exists + get tenant_id
    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select("tenant_id")
      .eq("id", projectId)
      .single();

    if (projectError || !project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // Get all tenant members for this project
    const { data: members, error: membersError } = await supabase
      .from("tenant_members")
      .select("user_id, role")
      .eq("tenant_id", project.tenant_id);

    if (membersError) {
      return NextResponse.json({ error: membersError.message }, { status: 500 });
    }

    if (!members || members.length === 0) {
      return NextResponse.json([]);
    }

    // Build a set of user_ids for this tenant
    const userIds = members.map((m) => m.user_id);

    // Fetch user details only for tenant members (not all users globally)
    const { data: { users: allUsers }, error: usersError } =
      await supabase.auth.admin.listUsers();

    if (usersError) {
      return NextResponse.json({ error: usersError.message }, { status: 500 });
    }

    // Build user role map
    const userRoles: Record<string, string> = {};
    members.forEach((m) => {
      userRoles[m.user_id] = m.role;
    });

    // Filter out super_admin and admin
    const users = allUsers
      .filter((u) => userIds.includes(u.id))
      .filter((u) => {
        const role = userRoles[u.id];
        return role !== "admin" && role !== "super_admin";
      })
      .map((u) => ({
        id: u.id,
        name:
          u.user_metadata?.full_name ||
          u.user_metadata?.name ||
          u.email ||
          "Unknown",
        email: u.email || "Unknown",
        role: userRoles[u.id] || "",
      }));

    return NextResponse.json(users);
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Unexpected server error" },
      { status: 500 }
    );
  }
}
