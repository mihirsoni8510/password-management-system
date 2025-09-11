import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function POST(req: Request, context: { params: { id: string } }) {
  const { params } = await context;

  const supabase = await createClient({ useServiceRole: true });
  const tenantId = params.id;

  try {
    const { email, role } = await req.json();

    if (!email || !role) {
      return NextResponse.json(
        { error: "Email and role are required" },
        { status: 400 }
      );
    }

    const { data: users, error: listError } =
      await supabase.auth.admin.listUsers();

    if (listError) throw listError;

    const user = users.users.find((u) => u.email === email);

    if (!user) {
      return NextResponse.json(
        { error: "User not found in Supabase" },
        { status: 404 }
      );
    }

    // 2️⃣ Insert into tenant_members
    const { error: insertError } = await supabase
      .from("tenant_members")
      .insert([
        {
          tenant_id: tenantId,
          user_id: user.id,
          role,
        },
      ]);

    if (insertError) throw insertError;

    return NextResponse.json({
      success: true,
      message: `User ${email} invited to tenant ${tenantId} as ${role}`,
    });
  } catch (error: unknown) {
    console.error("Invite error:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Something went wrong",
      },
      { status: 500 }
    );
  }
}
