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
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextType>({
  session: null,
  user: null,
  loading: true,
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
  const [sessionExpired, setSessionExpired] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  // Check session on route change
  useEffect(() => {
    let ignore = false;
    const checkSessionOnRoute = async () => {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        // Try to refresh
        const { data: { session: refreshed } } = await supabase.auth.refreshSession();
        if (!refreshed) {
          setSessionExpired(true);
          setLoading(false);
          return;
        } else {
          setSession(refreshed);
          setUser(refreshed.user);
        }
      } else {
        setSession(session);
        setUser(session.user);
        setSessionExpired(false);
      }
      setLoading(false);
    };
    checkSessionOnRoute();
    return () => {
      ignore = true;
    };
  }, [pathname]);

  useEffect(() => {
    let mounted = true;

    // Get initial session with retry logic and timeout
    const getInitialSession = async () => {
      let retryCount = 0;
      const maxRetries = 3;
      
      while (retryCount <= maxRetries && mounted) {
        try {
          // Add timeout to prevent hanging
          const sessionPromise = supabase.auth.getSession();
          const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error("Session fetch timeout")), 8000)
          );
          
          const result = await Promise.race([
            sessionPromise,
            timeoutPromise
          ]);
          
          if (result && typeof result === 'object' && 'data' in result) {
            const { data: { session: initialSession }, error } = result as AuthResponse;
            
            if (error) {
              console.error('Error getting initial session:', error);
              
              // Only try refresh if it's not a network error
              if (!error.message?.includes('fetch failed') && !error.message?.includes('timeout')) {
                const { data: { session: refreshedSession }, error: refreshError } = 
                  await supabase.auth.refreshSession();
                
                if (!refreshError && refreshedSession && mounted) {
                  setSession(refreshedSession);
                  setUser(refreshedSession.user);
                  return; // Success, exit function
                }
              }
            } else if (initialSession && mounted) {
              setSession(initialSession);
              setUser(initialSession.user);
              return; // Success, exit function
            }
          }
          
          // If we get here, there was an error or no session
          break;
          
        } catch (error) {
          console.error(`Session initialization error (attempt ${retryCount + 1}):`, error);
          retryCount++;
          
          if (retryCount <= maxRetries) {
            // Wait before retry (exponential backoff)
            await new Promise(resolve => setTimeout(resolve, Math.pow(2, retryCount) * 500));
          }
        }
      }
      
      // Final cleanup
      if (mounted) {
        setLoading(false);
      }
    };

    getInitialSession();

    // Listen for auth changes with debouncing to prevent rapid state updates
    let authChangeTimeout: NodeJS.Timeout | null = null;
    
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, currentSession) => {
        if (!mounted) return;
        
        // Debounce auth state changes to prevent rapid successive updates
        if (authChangeTimeout) {
          clearTimeout(authChangeTimeout);
        }
        
        authChangeTimeout = setTimeout(() => {
          if (!mounted) return;
          
          console.log('Auth event:', event);
          
          setSession(currentSession);
          setUser(currentSession?.user ?? null);
          
          // Only set loading to false if we're not in the middle of a refresh
          if (event !== 'TOKEN_REFRESHED') {
            setLoading(false);
          }

          // Handle different auth events
          switch (event) {
            case 'SIGNED_OUT':
              router.push('/login');
              break;
            case 'TOKEN_REFRESHED':
              console.log('Token refreshed successfully');
              break;
            case 'SIGNED_IN':
              console.log('User signed in successfully');
              setLoading(false); // Ensure loading is false on sign in
              break;
          }
        }, 300); // 300ms debounce for session provider
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [router]);

  const signOut = async () => {
    try {
      setLoading(true);
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error('Sign out error:', error);
      }
    } catch (error) {
      console.error('Sign out error:', error);
    } finally {
      setLoading(false);
    }
  };

  const value = {
    session,
    user,
    loading,
    signOut,
  };


  return (
    <SessionContext.Provider value={value}>
      {children}
    </SessionContext.Provider>
  );
}
