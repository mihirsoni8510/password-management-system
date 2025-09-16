// import { type NextRequest, NextResponse } from "next/server";
// import { updateSession } from "./supabase/middleware";

// export async function middleware(request: NextRequest) {
//   const response = await updateSession(request);

//   // Read role from cookie (set in updateSession)
//   const role = response.cookies.get("sb-user-role")?.value || "user";

//   const { pathname } = request.nextUrl;

//   // Example: Restrict /admin to only super_admin and admin users
//   // Uncomment and modify if you have admin routes
//   /*
//   if (pathname.startsWith("/admin")) {
//     if (!["super_admin", "admin"].includes(role)) {
//       const url = request.nextUrl.clone();
//       url.pathname = "/dashboard"; // redirect unauthorized users
//       return NextResponse.redirect(url);
//     }
//   }
//   */

//   return response;
// }

// export const config = {
//   matcher: [
//     "/((?!_next|favicon.ico|login).*)", // exclude _next, favicon, login
//   ],
// };
// middleware.ts



import { NextRequest, NextResponse } from "next/server";
import { updateSession } from "./supabase/middleware";

export async function middleware(request: NextRequest) {
  // Call your session updater
  const response = await updateSession(request);

  // Read role from cookie (set in updateSession)
  const role = response.cookies.get("sb-user-role")?.value || "user";

  const { pathname } = request.nextUrl;

  // Example: restrict /admin to super_admin/admin
  /*
  if (pathname.startsWith("/admin")) {
    if (!["super_admin", "admin"].includes(role)) {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      return NextResponse.redirect(url);
    }
  }
  */

  return response;
}

// Exclude certain routes from middleware
export const config = {
  matcher: [
    // exclude _next, favicon, login, and set-password
    "/((?!_next|favicon.ico|login|set-password).*)",
  ],
};
