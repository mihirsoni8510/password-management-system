import { createServerClient as createClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
export async function createServerClient(p0?: { useServiceRole?: boolean }) {
  try {
    const cookieStore = await cookies();

    const useServiceRole = !!p0?.useServiceRole;

    return createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      useServiceRole
        ? process.env.SUPABASE_SERVICE_ROLE_KEY!
        : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get(name: string) {
            try {
              return cookieStore.get(name)?.value ?? null;
            } catch (err) {
              console.error(`Supabase cookie get failed for "${name}":`, err);
              return null;
            }
          },
          set(name: string, value: string, options: CookieOptions) {
            try {
              cookieStore.set({ name, value, ...options });
            } catch (err) {
              console.error(`Supabase cookie set failed for "${name}":`, err);
            }
          },
          remove(name: string, options: CookieOptions) {
            try {
              cookieStore.set({ name, value: "", ...options });
            } catch (err) {
              console.error(`Supabase cookie remove failed for "${name}":`, err);
            }
          },
        },
      }
    );
  } catch (err) {
    console.error("Failed to create Supabase server client:", err);
    throw err;
  }
}


/**
 * Create a Supabase admin client (service role, no cookies).
 */
export function createAdminClient() {
  try {
    return createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
        cookies: {
          get() {
            return null;
          },
          set(_name: string, _value: string, _options: CookieOptions) {
            // no-op
          },
          remove(_name: string, _options: CookieOptions) {
            // no-op
          },
        },
      }
    );
  } catch (err) {
    console.error("Failed to create Supabase admin client:", err);
    throw err;
  }
}
