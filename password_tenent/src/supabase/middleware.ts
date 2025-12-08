import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  // Define public paths FIRST so we can short-circuit middleware
  // and avoid any unnecessary auth work / redirects for them.
  const publicPaths = ["/login", "/favicon.ico"];
  const { pathname } = request.nextUrl;

  // Allow public paths to pass through untouched
  if (publicPaths.some((path) => pathname.startsWith(path))) {
    return NextResponse.next();
  }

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

  // Get user after session validation for protected routes
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // If user is not authenticated on a protected route, redirect
  if (!user) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  // Get user role from tenant_members table (with timeout to prevent blocking)
  try {
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Role fetch timeout")), 100)
    );

    const rolePromise = supabase
      .from("tenant_members")
      .select("role")
      .eq("user_id", user.id)
      .limit(1);

    const result = await Promise.race([
      rolePromise,
      timeoutPromise
    ]) as { data: Array<{ role: string }> | null };

    if (result?.data && result.data.length > 0) {
      const roles = result.data.map((m) => m.role);
      // Role determined but not used in middleware - available for future use
      if (roles.includes("super_admin")) {
        // super_admin role detected
      } else if (roles.includes("admin")) {
        // admin role detected
      }
    }
  } catch {
    // Silent fail - role check is optional
  }

  return supabaseResponse;
}
