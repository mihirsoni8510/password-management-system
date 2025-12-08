import { NextRequest, NextResponse } from "next/server";
import { updateSession } from "./supabase/middleware";

export async function middleware(request: NextRequest) {
  const response = await updateSession(request);
  return response;
}

// Exclude certain routes from middleware
export const config = {
  matcher: [
    // exclude _next, favicon, login, and set-password
    "/((?!_next|favicon.ico|login|set-password).*)",
  ],
};
