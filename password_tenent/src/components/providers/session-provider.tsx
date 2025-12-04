'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import { Session, User, AuthResponse } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { usePathname } from 'next/navigation';

interface SessionContextType {
  session: Session | null;
  user: User | null;
  loading: boolean;
  isLoggingOut: boolean;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextType>({
  session: null,
  user: null,
  loading: true,
  isLoggingOut: false,
  signOut: async () => {},
});

export const useSession = () => {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useSession must be used within SessionProvider');
  }
  return context;
};

interface SessionProviderProps {
  children: ReactNode;
}

export function SessionProvider({ children }: SessionProviderProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  // Check session on route change
  useEffect(() => {
    let isMounted = true;
    
    const checkSession = async () => {
      if (!isMounted) return;
      
      setLoading(true);
      
      try {
        // First try to get the current session
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) throw error;
        
        if (!session) {
          // If no session, try to refresh
          const { data: { session: refreshed }, error: refreshError } = 
            await supabase.auth.refreshSession();
            
          if (refreshError) throw refreshError;
          
          if (refreshed) {
            if (isMounted) {
              setSession(refreshed);
              setUser(refreshed.user);
              setSessionExpired(false);
            }
          } else {
            if (isMounted) {
              setSessionExpired(true);
            }
          }
        } else if (isMounted) {
          // We have a valid session
          setSession(session);
          setUser(session.user);
          setSessionExpired(false);
        }
      } catch (error) {
        console.error('Session check error:', error);
        if (isMounted) {
          setSessionExpired(true);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };
    
    checkSession();
    
    // Set up auth state change listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!isMounted) return;
      
      if (event === 'SIGNED_IN') {
        // When signed in, update the session and user
        if (session) {
          setSession(session);
          setUser(session.user);
          setSessionExpired(false);
        }
      } else if (event === 'SIGNED_OUT') {
        setSession(null);
        setUser(null);
        setSessionExpired(true);
      } else if (event === 'TOKEN_REFRESHED') {
        // Update session on token refresh
        const { data: { session: currentSession } } = await supabase.auth.getSession();
        if (currentSession) {
          setSession(currentSession);
          setUser(currentSession.user);
        }
      }
    });
    
    return () => {
      isMounted = false;
      subscription?.unsubscribe();
    };
  }, [pathname]);

  useEffect(() => {
    let isMounted = true;
    let authChangeTimeout: NodeJS.Timeout | null = null;
    let subscription: { unsubscribe: () => void } | null = null;

    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'visible') {
        // When tab becomes active, validate session and trigger state update
        try {
          const { data: { session: currentSession }, error } = await supabase.auth.getSession();
          if (error) throw error;
          
          if (isMounted) {
            if (!currentSession && session) {
              // Session expired, clear state
              setSession(null);
              setUser(null);
            } else if (currentSession) {
              // Session exists - always update to trigger child component re-renders
              // This ensures Navbar and other components refresh their state
              setSession(currentSession);
              setUser(currentSession.user);
              setLoading(false); // Ensure loading is false
            }
          }
        } catch (error) {
          console.error('Error validating session on visibility change:', error);
        }
      }
    };

    const getInitialSession = async () => {
      if (!isMounted) return;
      
      setLoading(true);
      let retryCount = 0;
      const maxRetries = 2;

      while (retryCount <= maxRetries && isMounted) {
        try {
          const { data: { session: initialSession }, error } = await supabase.auth.getSession();
          
          if (error) throw error;
          
          if (initialSession && isMounted) {
            setSession(initialSession);
            setUser(initialSession.user);
            setLoading(false);
            return;
          }
          
          break;
        } catch (error) {
          console.error(`Session initialization error (attempt ${retryCount + 1}):`, error);
          retryCount++;
          
          if (retryCount <= maxRetries) {
            await new Promise(resolve => setTimeout(resolve, 1000 * retryCount));
          } else if (isMounted) {
            setLoading(false);
          }
        }
      }
      
      if (isMounted) {
        setLoading(false);
      }
    };

    // Add visibility change listener
    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    // Get initial session
    getInitialSession();

    // Set up auth state change listener
    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event, currentSession) => {
        if (!isMounted) return;
        
        // Clear any pending timeout
        if (authChangeTimeout) {
          clearTimeout(authChangeTimeout);
        }
        
        // Handle SIGNED_OUT event immediately without debounce
        if (event === 'SIGNED_OUT') {
          if (isMounted) {
            setSession(null);
            setUser(null);
            setLoading(false);
          }
          return;
        }
        
        // Debounce other events
        authChangeTimeout = setTimeout(() => {
          if (!isMounted) return;
          
          setSession(currentSession);
          setUser(currentSession?.user ?? null);
          setLoading(false);

          switch (event) {
            case 'TOKEN_REFRESHED':
              break;
            case 'SIGNED_IN':
              break;
          }
        }, 100);
      }
    );
    
    subscription = authListener.subscription;

    // Cleanup function
    return () => {
      isMounted = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (authChangeTimeout) clearTimeout(authChangeTimeout);
      if (subscription) subscription.unsubscribe();
    };
  }, [router]);

  const signOut = async () => {
    try {
      // Set logout state immediately to hide all content
      setIsLoggingOut(true);
      
      // Clear state immediately for instant UI update
      setSession(null);
      setUser(null);
      setLoading(true); // Keep loading true during logout
      
      // Clear any existing auth state
      await supabase.auth.signOut({ scope: 'local' });
      
      // Perform the full sign out in the background
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error('Sign out error:', error);
      }
      
      // Redirect to login after signout completes
      router.push('/login');
      
    } catch (error) {
      console.error('Sign out error:', error);
      router.push('/login');
    } finally {
      // Reset states after redirect
      setTimeout(() => {
        setIsLoggingOut(false);
        setLoading(false);
      }, 500);
    }
  };

  const value = {
    session,
    user,
    loading,
    isLoggingOut,
    signOut,
  };


  return (
    <SessionContext.Provider value={value}>
      {children}
    </SessionContext.Provider>
  );
}