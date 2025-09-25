// import { NextRequest, NextResponse } from "next/server";
// import { createClient } from "@/utils/supabase/server";
// import { SupabaseClient } from "@supabase/supabase-js";
// import { randomUUID } from "crypto";

// async function isSuperAdmin(supabase: SupabaseClient, userId: string) {
//   const { data, error } = await supabase
//     .from("tenant_members")
//     .select("role")
//     .eq("user_id", userId)
//     .eq("role", "super_admin")
//     .maybeSingle();

//   return !error && data != null;
// }

// export async function PATCH(
//   req: NextRequest,
//   { params }: { params: Promise<{ id: string }> }
// ) {
//   const body = await req.json();
//   const supabase = await createClient({ useServiceRole: true });
//   const { id } = await params;

//   // Case 1: Handle pending member activation (email + user_id present)
//   if (body.email && body.user_id) {
//     const { email, user_id } = body;

//     // 1️⃣ Update tenant_members: assign user_id + set status active
//     const { data: updatedMember, error: updateError } = await supabase
//       .from("tenant_members")
//       .update({ user_id, status: "active" })
//       .eq("email", email.toLowerCase())
//       .eq("tenant_id", id)
//       .select()
//       .maybeSingle();

//     if (updateError) {
//       console.error("Error updating tenant_member:", updateError);
//       return NextResponse.json({ error: updateError.message }, { status: 500 });
//     }

//     if (!updatedMember) {
//       return NextResponse.json(
//         { error: "No pending invitation found" },
//         { status: 404 }
//       );
//     }

//     // 2️⃣ Assign credential permissions for this user
//     const { data: credentials, error: credError } = await supabase
//       .from("credentials")
//       .select("id")
//       .eq("project_id", id);

//     if (credError) {
//       console.error("Error fetching credentials:", credError);
//       return NextResponse.json({ error: credError.message }, { status: 500 });
//     }

//     if (credentials && credentials.length > 0) {
//       const permissionsData = credentials.map((cred) => ({
//         id: randomUUID(),
//         credential_id: cred.id,
//         user_id,
//         permission: "view", // default permission
//         granted_at: new Date().toISOString(),
//       }));

//       const { error: permError } = await supabase
//         .from("credential_permissions")
//         .insert(permissionsData);

//       if (permError) {
//         console.error("Error inserting credential permissions:", permError);
//         return NextResponse.json({ error: permError.message }, { status: 500 });
//       }
//     }

//     return NextResponse.json({ success: true, updated: updatedMember });
//   }

//   // Case 2: Handle tenant update (name + metadata)
//   if (!id) {
//     return NextResponse.json({ error: "Tenant ID required" }, { status: 400 });
//   }

//   const {
//     data: { user },
//     error: authError,
//   } = await supabase.auth.getUser();

//   if (authError || !user) {
//     return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
//   }

//   const { name, metadata } = body;

//   const { data: memberData, error: memberError } = await supabase
//     .from("tenant_members")
//     .select("role")
//     .eq("tenant_id", id)
//     .eq("user_id", user.id)
//     .maybeSingle();

//   let member = memberData;

//   if (memberError) {
//     return NextResponse.json({ error: "Access denied" }, { status: 403 });
//   }

//   if (!member) {
//     const superAdmin = await isSuperAdmin(supabase, user.id);
//     if (!superAdmin) {
//       return NextResponse.json({ error: "Access denied" }, { status: 403 });
//     }
//     member = { role: "super_admin" };
//   }

//   if (!["super_admin", "admin"].includes(member.role)) {
//     return NextResponse.json({ error: "Forbidden" }, { status: 403 });
//   }

//   const { data, error } = await supabase
//     .from("tenants")
//     .update({ name, metadata })
//     .eq("id", id)
//     .select("*")
//     .maybeSingle();

//   if (error) {
//     return NextResponse.json({ error: error.message }, { status: 500 });
//   }

//   return NextResponse.json(data);
// }


import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";

async function isSuperAdmin(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("tenant_members")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "super_admin")
    .maybeSingle();

  return !error && data != null;
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const body = await req.json();
  const supabase = await createClient({ useServiceRole: true });
  const { id } = await params;

  // Case 1: Handle pending member activation (email + user_id present)
  if (body.email && body.user_id) {
    const { email, user_id } = body;

    // 1️⃣ Update tenant_members: assign user_id + set status active
    const { data: updatedMember, error: updateError } = await supabase
      .from("tenant_members")
      .update({ user_id, status: "active" })
      .eq("email", email.toLowerCase())
      .eq("tenant_id", id)
      .select()
      .maybeSingle();

    if (updateError) {
      console.error("Error updating tenant_member:", updateError);
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    if (!updatedMember) {
      return NextResponse.json(
        { error: "No pending invitation found" },
        { status: 404 }
      );
    }

    // 2️⃣ Assign credential permissions for this user
    const { data: credentials, error: credError } = await supabase
      .from("credentials")
      .select("id")
      .eq("project_id", id);

    if (credError) {
      console.error("Error fetching credentials:", credError);
      return NextResponse.json({ error: credError.message }, { status: 500 });
    }

    if (credentials && credentials.length > 0) {
      const permissionsData = credentials.map((cred) => ({
        id: randomUUID(),
        credential_id: cred.id,
        user_id,
        permission: "view", // default permission
        granted_at: new Date().toISOString(),
      }));

      const { error: permError } = await supabase
        .from("credential_permissions")
        .insert(permissionsData);

      if (permError) {
        console.error("Error inserting credential permissions:", permError);
        return NextResponse.json({ error: permError.message }, { status: 500 });
      }
    }

    return NextResponse.json({ success: true, updated: updatedMember });
  }

  // Case 2: Handle tenant update (name + metadata)
  if (!id) {
    return NextResponse.json({ error: "Tenant ID required" }, { status: 400 });
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { name, metadata } = body;

  const { data: memberData, error: memberError } = await supabase
    .from("tenant_members")
    .select("role")
    .eq("tenant_id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  let member = memberData;

  if (memberError) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }

  if (!member) {
    const superAdmin = await isSuperAdmin(supabase, user.id);
    if (!superAdmin) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    member = { role: "super_admin" };
  }

  if (!["super_admin", "admin"].includes(member.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data, error } = await supabase
    .from("tenants")
    .update({ name, metadata })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
