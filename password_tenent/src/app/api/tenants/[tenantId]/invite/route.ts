// import { NextResponse } from "next/server";
// import { createServerClient } from "@supabase/ssr";

// export async function POST(req: Request, { params }: { params: { tenantId: string } }) {
//   const supabase = createServerClient(
//     process.env.NEXT_PUBLIC_SUPABASE_URL!,
//     process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
//     { cookies: () => new Headers(req.headers) }
//   );

//   const { email, role } = await req.json();
//   const tenantId = params.tenantId;

//   // Invite user (will be created on first login)
//   const { data: { user }, error: inviteError } = await supabase.auth.admin.inviteUserByEmail(email);

//   if (inviteError) return NextResponse.json({ error: inviteError.message }, { status: 400 });

//   await supabase.from("tenant_members").insert([
//     { tenant_id: tenantId, user_id: user.id, role }
//   ]);

//   return NextResponse.json({ message: "User invited", user });
// }

import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(req: Request, { params }: { params: { tenantId: string } }) {
  const { tenantId } = params;
  const { email, role } = await req.json();

  if (!email || !role) {
    return NextResponse.json({ error: "Email and role required" }, { status: 400 });
  }

  // Create admin client with Service Role Key
  const adminClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  // Invite user (they will receive email)
  const { data: user, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(email);

  if (inviteError) {
    return NextResponse.json({ error: inviteError.message }, { status: 400 });
  }

  // Link user to tenant
  const { error: insertError } = await adminClient.from("tenant_members").insert([
    { tenant_id: tenantId, user_id: user.user.id, role }
  ]);

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 400 });
  }

  return NextResponse.json({ message: "User invited successfully", user });
}
