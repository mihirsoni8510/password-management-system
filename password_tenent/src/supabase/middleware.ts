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

  // Try to refresh the session first
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  // If no session or session is expired, try to refresh
  if (!session || sessionError) {
    const { data: { session: refreshedSession }, error: refreshError } = 
      await supabase.auth.refreshSession();
    
    if (refreshError || !refreshedSession) {
      // Session refresh failed, user needs to login again
      const publicPaths = ["/login", "/favicon.ico", "/set-password"];
      if (publicPaths.some((path) => request.nextUrl.pathname.startsWith(path))) {
        return supabaseResponse;
      }
      
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      return NextResponse.redirect(url);
    }
  }

  // Get user after session validation
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    console.error("Error getting user:", userError);
  }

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

  // Get user role from tenant_members table (with timeout to prevent blocking)
  let role = "user"; // default role
  
  try {
    // Add timeout to prevent middleware from hanging (increased from 2s to 5s)
    const rolePromise = supabase
      .from("tenant_members")
      .select("role")
      .eq("user_id", user.id)
      .single(); // Use single() for better performance if expecting one result

    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error("Role fetch timeout")), 5000)
    );

    // Add retry logic for failed requests
    let retryCount = 0;
    const maxRetries = 2;
    
    while (retryCount <= maxRetries) {
      try {
        const result = await Promise.race([
          rolePromise,
          timeoutPromise
        ]) as { data: { role: string } | null };

        if (result?.data?.role) {
          role = result.data.role;
          break; // Success, exit retry loop
        } else {
          // If no role found, try fetching all roles for this user
          const { data: tenantMembers } = await supabase
            .from("tenant_members")
            .select("role")
            .eq("user_id", user.id);

          if (tenantMembers && tenantMembers.length > 0) {
            // Determine the highest role if user has multiple tenant memberships
            const roles = tenantMembers.map((m: { role: string }) => m.role);
            if (roles.includes("super_admin")) {
              role = "super_admin";
            } else if (roles.includes("admin")) {
              role = "admin";
            } else {
              role = "user";
            }
          }
          break; // Exit retry loop after successful query
        }
      } catch (retryError) {
        retryCount++;
        if (retryCount > maxRetries) {
          throw retryError;
        }
        // Wait briefly before retry
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
  } catch (error) {
    console.error("Error fetching user role (using default):", error);
    // Keep default role "user" on error or timeout
  }

  // Store role into cookie for later checks
  supabaseResponse.cookies.set("sb-user-role", role, {
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 // 24 hours
  });

  return supabaseResponse;
}
