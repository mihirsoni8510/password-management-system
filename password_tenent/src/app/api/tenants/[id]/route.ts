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

// ✅ GET tenant by id
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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

  const { data, error } = await supabase
    .from("tenants")
    .select(
      `
      id,
      name,
      metadata,
      created_at,
      projects (
        id,
        name,
        client_name,
        start_date
      ),
      tenant_members (
        role,
        user_id
      )
    `
    )
    .eq("id", id)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ...(typeof data === "object" && data !== null ? data : {}),
    role: member.role,
  });
}

// // ✅ PATCH tenant by id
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

// ✅ DELETE tenant by id
export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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

  const { error } = await supabase.from("tenants").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
