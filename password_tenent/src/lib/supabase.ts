import { createBrowserClient } from "@supabase/ssr";

export const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
      flowType: 'pkce'
    }
  }
);

// Enhanced session management
let sessionCheckInterval: NodeJS.Timeout | null = null;

// Auto-refresh session every 4 minutes to prevent expiration
const startSessionRefresh = () => {
  if (sessionCheckInterval) return; // Already running
  
  sessionCheckInterval = setInterval(async () => {
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      
      if (session && !error) {
        // Check if session expires in next 5 minutes
        const expiresAt = new Date(session.expires_at! * 1000);
        const now = new Date();
        const minutesUntilExpiry = (expiresAt.getTime() - now.getTime()) / (1000 * 60);
        
        if (minutesUntilExpiry < 5) {
          console.log('Refreshing session proactively...');
          await supabase.auth.refreshSession();
        }
      }
    } catch (error) {
      console.error('Session refresh error:', error);
    }
  }, 4 * 60 * 1000); // Check every 4 minutes
};

// Stop session refresh
const stopSessionRefresh = () => {
  if (sessionCheckInterval) {
    clearInterval(sessionCheckInterval);
    sessionCheckInterval = null;
  }
};

// Listen for auth state changes
supabase.auth.onAuthStateChange((event, session) => {
  console.log('Auth state changed:', event);
  
  if (event === 'SIGNED_IN' && session) {
    startSessionRefresh();
  } else if (event === 'SIGNED_OUT') {
    stopSessionRefresh();
  } else if (event === 'TOKEN_REFRESHED') {
    console.log('Token refreshed successfully');
  }
});

// Start session management if user is already logged in
(async () => {
  const { data: { session } } = await supabase.auth.getSession();
  if (session) {
    startSessionRefresh();
  }
})();
