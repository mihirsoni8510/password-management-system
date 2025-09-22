// import { NextRequest, NextResponse } from "next/server";
// import { createClient } from "@/utils/supabase/server";
// import { SupabaseClient } from "@supabase/supabase-js";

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
//   context: { params: Promise<{ id: string }> }
// ) {
//   const supabase = await createClient();
//   const { id } = await context.params;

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

//   const { name, metadata } = await req.json();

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
//     .select()
//     .single();

//   if (error) {
//     return NextResponse.json({ error: error.message }, { status: 500 });
//   }

//   return NextResponse.json(data);
// }

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { SupabaseClient } from "@supabase/supabase-js";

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
  context: { params: Promise<{ id: string }> }
) {
  const body = await req.json();

  // Case 1: Handle pending member activation (email + user_id present)
  if (body.email && body.user_id) {
    const supabase = await createClient({ useServiceRole: true });
    const { email, user_id } = body;

    const { data, error } = await supabase
      .from("tenant_members")
      .update({ user_id, status: "active" })
      .eq("email", email.toLowerCase())
      .is("user_id", null); // update only pending rows

    if (error) {
      console.error("Error updating tenant_member:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ updated: data });
  }

  // Case 2: Handle tenant update (name + metadata)
  const supabase = await createClient();
  const { id } = await context.params;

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
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

