// import { NextResponse } from "next/server";
// import { createClient } from "@/utils/supabase/server";
// import { randomUUID } from "crypto";

// export async function POST(req: Request) {
//   const supabase = await createClient({ useServiceRole: true });

//   try {
//     const { email, role, invitedByRole, tenantId } = await req.json();

//     if (!email || !role || !invitedByRole) {
//       return NextResponse.json(
//         { error: "Email, role and invitedByRole are required" },
//         { status: 400 }
//       );
//     }

//     let targetTenantId = tenantId;
//     let status: "active" | "pending" = "pending"; // default

//     // Super admin invites admin → create new tenant
//     if (invitedByRole === "super_admin" && role === "admin") {
//       const newTenantId = randomUUID();
//       const { error: tenantError } = await supabase
//         .from("tenants")
//         .insert([{ id: newTenantId, name: `${email.split("@")[0]}'s Tenant` }]);
//       if (tenantError) throw tenantError;

//       targetTenantId = newTenantId;
//       status = "active"; // admin invited by super_admin is immediately active
//     }

//     // // Admins cannot invite admins
//     // if (invitedByRole === "admin" && role === "admin") {
//     //   return NextResponse.json(
//     //     { error: "Admins cannot invite other admins" },
//     //     { status: 403 }
//     //   );
//     // }

//     if (!targetTenantId) {
//       return NextResponse.json(
//         { error: "TenantId is required for this invitation" },
//         { status: 400 }
//       );
//     }

//     // Invite user via Supabase (creates user if needed and sends email)
//     const { data: invitedUser, error: inviteError } =
//       await supabase.auth.admin.inviteUserByEmail(email, {
//         redirectTo: "http://localhost:3000/set-password", // ✅ send them to set-password page
//       });

//     if (inviteError) throw inviteError;

//     // Add tenant member
//     const { error: insertError } = await supabase.from("tenant_members").insert([
//       {
//         tenant_id: targetTenantId,
//         user_id: invitedUser?.user?.id || null, // may be null until user accepts
//         role,
//         email,
//         status, // active for admins, pending for normal users
       
//       },
//     ]);

//     if (insertError) throw insertError;

//     return NextResponse.json({
//       success: true,
//       message: `Invitation sent to ${email}. Added to tenant ${targetTenantId} as ${role} with ${status} status.`,
//     });
//   } catch (error: unknown) {
//     console.error("Invite error:", error);
//     return NextResponse.json(
//       { error: error instanceof Error ? error.message : "Something went wrong" },
//       { status: 500 }
//     );
//   }
// }

import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { randomUUID } from "crypto";

export async function POST(req: Request) {
  const supabase = await createClient({ useServiceRole: true });

  try {
    const { email, role, invitedByRole, tenantId } = await req.json();

    if (!email || !role || !invitedByRole) {
      return NextResponse.json(
        { error: "Email, role and invitedByRole are required" },
        { status: 400 }
      );
    }

    let targetTenantId = tenantId;
    let status: "active" | "pending" = "pending"; // default

    // Super admin invites admin → create new tenant
    if (invitedByRole === "super_admin" && role === "admin") {
      const newTenantId = randomUUID();
      const { error: tenantError } = await supabase
        .from("tenants")
        .insert([{ id: newTenantId, name: `${email.split("@")[0]}'s Tenant` }]);

      if (tenantError) throw tenantError;

      targetTenantId = newTenantId;
      status = "active"; // admin invited by super_admin is immediately active
    }

    // Admin invites admin → use current tenant (do NOT create a new tenant)
    if (invitedByRole === "admin" && role === "admin") {
      if (!tenantId) {
        return NextResponse.json(
          { error: "TenantId is required when admin invites admin" },
          { status: 400 }
        );
      }
      targetTenantId = tenantId;
      status = "active"; // new admin becomes active immediately
    }

    if (!targetTenantId) {
      return NextResponse.json(
        { error: "TenantId is required for this invitation" },
        { status: 400 }
      );
    }

    // Invite user via Supabase (creates user if needed and sends email)
    const { data: invitedUser, error: inviteError } =
      await supabase.auth.admin.inviteUserByEmail(email, {
        redirectTo: "http://localhost:3000/set-password", // ✅ send them to set-password page
      });

    if (inviteError) throw inviteError;

    // Add tenant member
    const { error: insertError } = await supabase.from("tenant_members").insert([
      {
        tenant_id: targetTenantId,
        user_id: invitedUser?.user?.id || null, // may be null until user accepts
        role,
        email,
        status,
      },
    ]);

    if (insertError) throw insertError;

    return NextResponse.json({
      success: true,
      message: `Invitation sent to ${email}. Added to tenant ${targetTenantId} as ${role} with ${status} status.`,
    });
  } catch (error: unknown) {
    console.error("Invite error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Something went wrong" },
      { status: 500 }
    );
  }
}
