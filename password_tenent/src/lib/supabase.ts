import { createBrowserClient } from "@supabase/ssr";

export const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  {
    auth: {
      autoRefreshToken: true, // Supabase handles token refresh automatically
      persistSession: true,
      detectSessionInUrl: true,
      flowType: 'pkce'
    }
  }
);
