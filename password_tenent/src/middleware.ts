

// import { type NextRequest, NextResponse } from "next/server";
// import { updateSession } from "./supabase/middleware";

// export async function middleware(request: NextRequest) {
//   const response = await updateSession(request);

//   // Read role from cookie (set in updateSession)
//   const role = response.cookies.get("sb-user-role")?.value || "user";

//   const { pathname } = request.nextUrl;

//   // Restrict /admin to only super_admin and admin
//     //   if (pathname.startsWith("/admin")) {
//     //     if (!["super_admin", "admin"].includes(role)) {
//     //       const url = request.nextUrl.clone();
//     //       url.pathname = "/dashboard"; // redirect unauthorized users
//     //       return NextResponse.redirect(url);
//     //     }
//     //   }

//   return response;
// }

// export const config = {
//   matcher: [
//     "/((?!_next|favicon.ico|login).*)", // exclude _next, favicon, login
//   ],
// };

import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "./supabase/middleware";

export async function middleware(request: NextRequest) {
  const response = await updateSession(request);

  // Read role from cookie (set in updateSession)
  const role = response.cookies.get("sb-user-role")?.value || "user";

  const { pathname } = request.nextUrl;

  // Example: Restrict /admin to only super_admin and admin users
  // Uncomment and modify if you have admin routes
  /*
  if (pathname.startsWith("/admin")) {
    if (!["super_admin", "admin"].includes(role)) {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard"; // redirect unauthorized users
      return NextResponse.redirect(url);
    }
  }
  */

  return response;
}

export const config = {
  matcher: [
    "/((?!_next|favicon.ico|login).*)", // exclude _next, favicon, login
  ],
};
