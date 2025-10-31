import { createBrowserClient } from "@supabase/ssr";
import type { AuthResponse } from "@supabase/supabase-js";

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

// Auto-refresh session every 10 minutes to prevent expiration (further reduced frequency)
let isRefreshing = false; // Flag to prevent concurrent refreshes

const startSessionRefresh = () => {
  if (sessionCheckInterval) return; // Already running
  
  sessionCheckInterval = setInterval(async () => {
    // Skip if already refreshing to prevent concurrent operations
    if (isRefreshing) {
      console.log('Session refresh already in progress, skipping...');
      return;
    }
    
    try {
      isRefreshing = true;
      
      // Add timeout to prevent hanging
      const sessionPromise = supabase.auth.getSession();
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error("Session check timeout")), 5000)
      );
      
      const result = await Promise.race([
        sessionPromise,
        timeoutPromise
      ]);
      
      if (result && typeof result === 'object' && 'data' in result) {
        const { data: { session }, error } = result as AuthResponse;
        
        if (session && !error) {
          // Check if session expires in next 15 minutes (further increased buffer)
          const expiresAt = new Date((session.expires_at || 0) * 1000);
          const now = new Date();
          const minutesUntilExpiry = (expiresAt.getTime() - now.getTime()) / (1000 * 60);
          
          if (minutesUntilExpiry < 15) {
            console.log('Refreshing session proactively...');
            await supabase.auth.refreshSession();
          }
        }
      }
    } catch (error) {
      console.error('Session refresh error:', error);
    } finally {
      isRefreshing = false;
    }
  }, 10 * 60 * 1000); // Check every 10 minutes (further reduced frequency)
};

// Stop session refresh
const stopSessionRefresh = () => {
  if (sessionCheckInterval) {
    clearInterval(sessionCheckInterval);
    sessionCheckInterval = null;
  }
};

// Listen for auth state changes with debouncing to prevent cascading events
let authEventTimeout: NodeJS.Timeout | null = null;

supabase.auth.onAuthStateChange((event, session) => {
  // Debounce auth events to prevent rapid successive calls
  if (authEventTimeout) {
    clearTimeout(authEventTimeout);
  }
  
  authEventTimeout = setTimeout(() => {
    console.log('Auth state changed:', event);
    
    if (event === 'SIGNED_IN' && session) {
      startSessionRefresh();
    } else if (event === 'SIGNED_OUT') {
      stopSessionRefresh();
    } else if (event === 'TOKEN_REFRESHED') {
      console.log('Token refreshed successfully');
      // Don't restart session refresh on token refresh to avoid loops
    }
  }, 500); // 500ms debounce
});

// Start session management if user is already logged in
(async () => {
  const { data: { session } } = await supabase.auth.getSession();
  if (session) {
    startSessionRefresh();
  }
})();
