import { type NextRequest } from 'next/server'
import { updateSession } from './supabase/middleware';


export async function middleware(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: [
    // "/((?!_next|favicon.ico|$).*)",
     "/((?!_next|favicon.ico|login).*)", // exclude _next, favicon, login
  ],
};