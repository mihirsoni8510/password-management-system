import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  const supabaseResponse = NextResponse.next();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // PUBLIC PATHS (don’t redirect)
  const publicPaths = ["/login", "/favicon.ico"];
  if (publicPaths.some((path) => request.nextUrl.pathname.startsWith(path))) {
    return supabaseResponse;
  }

  // REDIRECT UNAUTHENTICATED USERS on protected routes
  if (!user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login"; // redirect to login page
    return NextResponse.redirect(url);
  }

  // Get user role from tenant_members table
  let role = "user"; // default role
  
  try {
    const { data: tenantMembers } = await supabase
      .from("tenant_members")
      .select("role")
      .eq("user_id", user.id);

    if (tenantMembers && tenantMembers.length > 0) {
      // Determine the highest role if user has multiple tenant memberships
      const roles = tenantMembers.map(m => m.role);
      if (roles.includes("super_admin")) {
        role = "super_admin";
      } else if (roles.includes("admin")) {
        role = "admin";
      } else {
        role = "user";
      }
    }
  } catch (error) {
    console.error("Error fetching user role:", error);
    // Keep default role "user" on error
  }

  // Store role into cookie for later checks
  supabaseResponse.cookies.set("sb-user-role", role);

  return supabaseResponse;
}
