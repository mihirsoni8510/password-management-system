// import { NextResponse } from "next/server";
// import { createClient } from "@/utils/supabase/server";
// import { randomUUID } from "crypto";

// export async function POST(req: Request) {
//   const supabase = await createClient({ useServiceRole: true });

//   console.log(process.env.NEXT_PUBLIC_APP_URL,'datatat')
//   try {
//     const { email, role, tenantId, invitedById } = await req.json();

//     if (!email || !role || !invitedById) {
//       return NextResponse.json(
//         { error: "Email, role and invitedById are required" },
//         { status: 400 }
//       );
//     }

//     // Get inviter role directly from DB
//     const { data: inviterMember, error: inviterError } = await supabase
//       .from("tenant_members")
//       .select("role, tenant_id")
//       .eq("user_id", invitedById)
//       .single();

//     if (inviterError || !inviterMember) {
//       return NextResponse.json(
//         { error: "Inviter not found or invalid" },
//         { status: 400 }
//       );
//     }

//     const invitedByRole = inviterMember.role;
//     let targetTenantId = tenantId;
//     let status: "active" | "pending" = "pending";
//     let actualRole: "admin" | "user" = role as "admin" | "user";
//     let permission: "view" | "manage" = "view";

//     // Super admin invites admin → create new tenant + manage permission
//     if (invitedByRole === "super_admin" && role === "admin") {
//       const newTenantId = randomUUID();
//       const { error: tenantError } = await supabase
//         .from("tenants")
//         .insert([
//           {
//             id: newTenantId,
//             name: `${email.split("@")[0]}'s Tenant`,
//             email: email.toLowerCase(),
//           },
//         ]);
//       if (tenantError) throw tenantError;
//       targetTenantId = newTenantId;
//       status = "active";
//       permission = "manage";
//     }

//     // Admin invites admin → same tenant, force "view"
//     else if (invitedByRole === "admin" && role === "admin") {
//       targetTenantId = inviterMember.tenant_id;
//       status = "active";
//       actualRole = "admin";
//       permission = "manage";
//     }

//     // Admin invites user → same tenant, "view"
//     else if (invitedByRole === "admin" && role === "user") {
//       targetTenantId = inviterMember.tenant_id;
//       status = "active";
//       actualRole = "user";
//       permission = "view";
//     }

//     // Other cases → tenantId must exist
//     else {
//       if (!targetTenantId) {
//         return NextResponse.json(
//           { error: "TenantId is required for this invitation" },
//           { status: 400 }
//         );
//       }
//       permission = role === "admin" ? "manage" : "view";
//     }

//     // Invite user via Supabase
//     const { data: invitedUser, error: inviteError } =
//       await supabase.auth.admin.inviteUserByEmail(email, {
//         redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/set-password`,
//         data: { tenant_id: targetTenantId, role: actualRole },
//       });

//     if (inviteError) throw inviteError;

//     // ✅ Step 1: Insert tenant member **with user_id null and pending status**
//     const { error: insertError } = await supabase
//       .from("tenant_members")
//       .insert([
//         {
//           tenant_id: targetTenantId,
//           user_id: null, // pending invite
//           role: actualRole,
//           email: email.toLowerCase(),
//           status,
//         },
//       ]);

//     if (insertError) throw insertError;

//     // ✅ Step 2: Fetch credentials of this tenant
//     const { data: credentials, error: credError } = await supabase
//       .from("credentials")
//       .select("id")
//       .eq("project_id", targetTenantId);

//     if (credError) throw credError;

//     // ✅ Step 3: Add credential permissions only if user_id exists
//     // For pending invites, user_id is null → permissions will be assigned after activation
//     if (credentials && credentials.length > 0 && invitedUser?.user?.id) {
//       const userId = invitedUser.user.id;
//       const permissionsData = credentials.map((cred) => ({
//         id: randomUUID(),
//         credential_id: cred.id,
//         user_id: userId,
//         permission,
//         granted_at: new Date().toISOString(),
//       }));

//       const { error: permError } = await supabase
//         .from("credential_permissions")
//         .insert(permissionsData);

//       if (permError) throw permError;
//     }

//     return NextResponse.json({
//       success: true,
//       message: `Invitation sent to ${email}. Added to tenant ${targetTenantId} as ${actualRole} with ${permission} permission and ${status} status.`,
//     });
//   } catch (error: unknown) {
//     return NextResponse.json(
//       {
//         error: error instanceof Error ? error.message : "Something went wrong",
//       },
//       { status: 500 }
//     );
//   }
// }
import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { randomUUID } from "crypto";

function getAppUrl() {
  if (!process.env.NEXT_PUBLIC_APP_URL) {
    throw new Error(
      "App URL not defined. Please set NEXT_PUBLIC_APP_URL in your environment."
    );
  }
  return process.env.NEXT_PUBLIC_APP_URL;
}

export async function POST(req: Request) {
  const supabase = await createClient({ useServiceRole: true });

  try {
    const { email, role, tenantId, invitedById } = await req.json();

    if (!email || !role || !invitedById) {
      return NextResponse.json(
        { error: "Email, role and invitedById are required" },
        { status: 400 }
      );
    }

    // Get inviter role directly from DB
    const { data: inviterMember, error: inviterError } = await supabase
      .from("tenant_members")
      .select("role, tenant_id")
      .eq("user_id", invitedById)
      .single();

    if (inviterError || !inviterMember) {
      return NextResponse.json(
        { error: "Inviter not found or invalid" },
        { status: 400 }
      );
    }

    const invitedByRole = inviterMember.role;
    let targetTenantId = tenantId;
    let status: "active" | "pending" = "pending";
    let actualRole: "admin" | "user" = role as "admin" | "user";
    let permission: "view" | "manage" = "view";

    // Super admin invites admin → create new tenant + manage permission
    if (invitedByRole === "super_admin" && role === "admin") {
      const newTenantId = randomUUID();
      const { error: tenantError } = await supabase
        .from("tenants")
        .insert([
          {
            id: newTenantId,
            name: `${email.split("@")[0]}'s Tenant`,
            email: email.toLowerCase(),
          },
        ]);
      if (tenantError) throw tenantError;
      targetTenantId = newTenantId;
      status = "active";
      permission = "manage";
    }

    // Admin invites admin → same tenant, manage
    else if (invitedByRole === "admin" && role === "admin") {
      targetTenantId = inviterMember.tenant_id;
      status = "active";
      actualRole = "admin";
      permission = "manage";
    }

    // Admin invites user → same tenant, view
    else if (invitedByRole === "admin" && role === "user") {
      targetTenantId = inviterMember.tenant_id;
      status = "active";
      actualRole = "user";
      permission = "view";
    }

    // Other cases → tenantId must exist
    else {
      if (!targetTenantId) {
        return NextResponse.json(
          { error: "TenantId is required for this invitation" },
          { status: 400 }
        );
      }
      permission = role === "admin" ? "manage" : "view";
    }

    // ✅ Use only NEXT_PUBLIC_APP_URL
    const appUrl = getAppUrl();

    // Invite user via Supabase
    const { data: invitedUser, error: inviteError } =
      await supabase.auth.admin.inviteUserByEmail(email, {
        redirectTo: `${appUrl}/set-password`,
        data: { tenant_id: targetTenantId, role: actualRole },
      });

    if (inviteError) throw inviteError;

    // Insert tenant member with pending/null user_id
    const { error: insertError } = await supabase
      .from("tenant_members")
      .insert([
        {
          tenant_id: targetTenantId,
          user_id: null,
          role: actualRole,
          email: email.toLowerCase(),
          status,
        },
      ]);

    if (insertError) throw insertError;

    // Fetch tenant credentials
    const { data: credentials, error: credError } = await supabase
      .from("credentials")
      .select("id")
      .eq("project_id", targetTenantId);

    if (credError) throw credError;

    // Add credential permissions if user_id exists
    if (credentials && credentials.length > 0 && invitedUser?.user?.id) {
      const userId = invitedUser.user.id;
      const permissionsData = credentials.map((cred) => ({
        id: randomUUID(),
        credential_id: cred.id,
        user_id: userId,
        permission,
        granted_at: new Date().toISOString(),
      }));

      const { error: permError } = await supabase
        .from("credential_permissions")
        .insert(permissionsData);

      if (permError) throw permError;
    }

    return NextResponse.json({
      success: true,
      message: `Invitation sent to ${email}. Added to tenant ${targetTenantId} as ${actualRole} with ${permission} permission and ${status} status.`,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Something went wrong",
      },
      { status: 500 }
    );
  }
}
