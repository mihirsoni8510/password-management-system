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

let isRefreshing = false;

const startSessionRefresh = () => {
  if (sessionCheckInterval) return; // Already running
  
  sessionCheckInterval = setInterval(async () => {
    // Skip if tab is not visible to prevent unnecessary background operations
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      return;
    }
    
    // Skip if already refreshing to prevent concurrent operations
    if (isRefreshing) {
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
          // Check if session expires in next 20 minutes (conservative buffer)
          const expiresAt = new Date((session.expires_at || 0) * 1000);
          const now = new Date();
          const minutesUntilExpiry = (expiresAt.getTime() - now.getTime()) / (1000 * 60);
          
          if (minutesUntilExpiry < 20) {
            await supabase.auth.refreshSession();
          }
        }
      }
    } catch (error) {
      // Silent error handling - session will be checked again on next interval
    } finally {
      isRefreshing = false;
    }
  }, 15 * 60 * 1000); // Check every 15 minutes (reduced frequency to minimize overhead)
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

    if (event === 'SIGNED_IN' && session) {
      startSessionRefresh();
    } else if (event === 'SIGNED_OUT') {
      stopSessionRefresh();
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
