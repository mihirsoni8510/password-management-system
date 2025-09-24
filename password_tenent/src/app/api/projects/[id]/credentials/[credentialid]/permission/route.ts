// import { NextResponse } from "next/server";
// import { createClient } from "@/utils/supabase/server";
// import { verifyAdminOrSuperAdmin } from "@/lib/role-checker";

// export async function GET(
//   req: Request,
//   context: { params: Promise<{ id: string; credentialid: string }> }
// ) {
//   const { id: project_id, credentialid: credential_id } = await context.params;
//   const actor_id = req.headers.get("x-user-id");

//   if (!credential_id || !project_id) {
//     return NextResponse.json(
//       { error: "Missing credential_id or project_id" },
//       { status: 400 }
//     );
//   }

//   if (!actor_id) {
//     return NextResponse.json(
//       { error: "Missing x-user-id header" },
//       { status: 401 }
//     );
//   }

//   const hasRole = await verifyAdminOrSuperAdmin(actor_id, credential_id);
//   if (!hasRole) {
//     return NextResponse.json({ error: "Forbidden" }, { status: 403 });
//   }

//   const supabase = await createClient({ useServiceRole: true });

//   const { data, error } = await supabase
//     .from("credential_permissions")
//     .select("id, user_id, permission, granted_at")
//     .eq("credential_id", credential_id)
//     .order("granted_at", { ascending: false });

//   if (error) {
//     console.error("Supabase error:", error);
//     return NextResponse.json({ error: error.message }, { status: 500 });
//   }

//   return NextResponse.json(data);
// }

// export async function POST(
//   req: Request,
//   context: { params: Promise<{ id: string; credentialid: string }> }
// ) {
//   const { id: project_id, credentialid: credential_id } = await context.params;
//   const actor_id = req.headers.get("x-user-id");

//   if (!credential_id || !project_id) {
//     return NextResponse.json(
//       { error: "Missing credential_id or project_id" },
//       { status: 400 }
//     );
//   }

//   if (!actor_id) {
//     return NextResponse.json(
//       { error: "Missing x-user-id header" },
//       { status: 401 }
//     );
//   }

//   const hasRole = await verifyAdminOrSuperAdmin(actor_id, credential_id);
//   if (!hasRole) {
//     return NextResponse.json({ error: "Forbidden" }, { status: 403 });
//   }

//   const body = await req.json();
//   const { user_id, permission } = body;

//   if (!user_id || !permission) {
//     return NextResponse.json(
//       { error: "Missing user_id or permission in request body" },
//       { status: 400 }
//     );
//   }

//   const supabase = await createClient({ useServiceRole: true });

//   // Insert new permission row
//   const { data, error } = await supabase
//     .from("credential_permissions")
//     .insert([
//       {
//         credential_id,
//         user_id,
//         permission,
//       },
//     ])
//     .select()
//     .single();

//   if (error) {
//     console.error("Supabase insert error:", error);
//     return NextResponse.json({ error: error.message }, { status: 500 });
//   }

//   return NextResponse.json(data);
// }
import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

// verifyAdminOrSuperAdmin checks if user is super_admin or has permissions for a credential
async function verifyAdminOrSuperAdmin(user_id: string, credential_id: string): Promise<boolean> {
  const supabase = await createClient({ useServiceRole: true });

  // 1. Check super_admins table
  const { data: superAdmin, error: saError } = await supabase
    .from("super_admins")
    .select("user_id")
    .eq("user_id", user_id)
    .limit(1)
    .single();

  if (saError) {
    console.error("Error checking super_admin status:", saError);
    throw saError;
  }

  if (superAdmin) {
    return true; // User is super_admin, allow access
  }

  // 2. Check credential_permissions table for admin permission on given credential
  const { data: permissionData, error: permError } = await supabase
    .from("credential_permissions")
    .select("user_id")
    .eq("user_id", user_id)
    .eq("credential_id", credential_id)
    .limit(1)
    .single();

  if (permError) {
    console.error("Error checking credential permissions:", permError);
    throw permError;
  }

  return permissionData !== null;
}

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string; credentialid: string }> }
) {
  const { id: project_id, credentialid: credential_id } = await context.params;
  const actor_id = req.headers.get("x-user-id");

  if (!credential_id || !project_id) {
    return NextResponse.json(
      { error: "Missing credential_id or project_id" },
      { status: 400 }
    );
  }

  if (!actor_id) {
    return NextResponse.json(
      { error: "Missing x-user-id header" },
      { status: 401 }
    );
  }

  let hasRole = false;
  try {
    hasRole = await verifyAdminOrSuperAdmin(actor_id, credential_id);
  } catch (err) {
    console.error("Role check error:", err);
    return NextResponse.json(
      {
        error: "Error verifying admin or super admin permissions",
      },
      {
        status: 500,
      }
    );
  }

  if (!hasRole) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const supabase = await createClient({ useServiceRole: true });

  const { data, error } = await supabase
    .from("credential_permissions")
    .select("id, user_id, permission, granted_at")
    .eq("credential_id", credential_id)
    .order("granted_at", { ascending: false });

  if (error) {
    console.error("Supabase error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string; credentialid: string }> }
) {
  const { id: project_id, credentialid: credential_id } = await context.params;
  const actor_id = req.headers.get("x-user-id");

  if (!credential_id || !project_id) {
    return NextResponse.json(
      { error: "Missing credential_id or project_id" },
      { status: 400 }
    );
  }

  if (!actor_id) {
    return NextResponse.json(
      { error: "Missing x-user-id header" },
      { status: 401 }
    );
  }

  try {
    const hasRole = await verifyAdminOrSuperAdmin(actor_id, credential_id);
    if (!hasRole) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } catch (err) {
    console.error("Role check error:", err);
    return NextResponse.json(
      {
        error: "Error verifying admin or super admin permissions",
      },
      {
        status: 500,
      }
    );
  }

  const body = await req.json();
  const { user_id, permission } = body;

  if (!user_id || !permission) {
    return NextResponse.json(
      { error: "Missing user_id or permission in request body" },
      { status: 400 }
    );
  }

  const supabase = await createClient({ useServiceRole: true });

  const { data, error } = await supabase
    .from("credential_permissions")
    .insert([
      {
        credential_id,
        user_id,
        permission,
      },
    ])
    .select()
    .single();

  if (error) {
    console.error("Supabase insert error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
