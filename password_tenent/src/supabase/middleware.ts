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

  // Store role into cookie for later checks
  const role = (user?.user_metadata?.role as string) || "user";
  supabaseResponse.cookies.set("sb-user-role", role);

  return supabaseResponse;
}
