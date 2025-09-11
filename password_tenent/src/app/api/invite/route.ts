import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { randomUUID } from "crypto";

export async function POST(req: Request) {
  const supabase = await createClient({ useServiceRole: true });

  try {
    const { email, role, invitedByRole, tenantId, permission } = await req.json();

    if (!email || !role || !invitedByRole) {
      return NextResponse.json(
        { error: "Email, role and invitedByRole are required" },
        { status: 400 }
      );
    }

    // Find user
    const { data: users, error: listError } = await supabase.auth.admin.listUsers();
    if (listError) throw listError;

    const user = users.users.find((u) => u.email === email);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    let targetTenantId = tenantId;

    // Super admin invites admin → create new tenant
    if (invitedByRole === "super_admin" && role === "admin") {
      const newTenantId = randomUUID();
      const { error: tenantError } = await supabase
        .from("tenants")
        .insert([{ id: newTenantId, name: `${email.split("@")[0]}'s Tenant` }]);

      if (tenantError) throw tenantError;
      targetTenantId = newTenantId;
    }

    // Admins cannot invite admins
    if (invitedByRole === "admin" && role === "admin") {
      return NextResponse.json(
        { error: "Admins cannot invite other admins" },
        { status: 403 }
      );
    }

    if (!targetTenantId) {
      return NextResponse.json(
        { error: "TenantId is required for this invitation" },
        { status: 400 }
      );
    }

    // Add tenant member with permission
    const { error: insertError } = await supabase
      .from("tenant_members")
      .insert([
        {
          tenant_id: targetTenantId,
          user_id: user.id,
          role,
         
        },
      ]);

    if (insertError) throw insertError;

    return NextResponse.json({
      success: true,
      message: `User ${email} invited to tenant ${targetTenantId} as ${role} with ${permission || "view"} permission`,
    });
  } catch (error: unknown) {
    console.error("Invite error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Something went wrong" },
      { status: 500 }
    );
  }
}
