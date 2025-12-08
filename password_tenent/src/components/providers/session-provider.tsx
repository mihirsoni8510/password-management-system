'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import { Session, User } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';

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
  signOut: async () => { },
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
  const router = useRouter();


  useEffect(() => {
    let isMounted = true;
    let subscription: { unsubscribe: () => void } | null = null;

    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'visible') {
        // When tab becomes active, validate session and trigger state update
        try {
          const { data: { session: currentSession }, error } = await supabase.auth.getSession();
          if (error) throw error;

          if (isMounted) {
            if (!currentSession && session) {

              setSession(null);
              setUser(null);
            } else if (currentSession) {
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
      try {
        const { data: { session: initialSession } } = await supabase.auth.getSession();

        if (initialSession && isMounted) {
          setSession(initialSession);
          setUser(initialSession.user);
        }
      } catch (error) {
        console.error('Session initialization error:', error);
      } finally {
        if (isMounted) setLoading(false);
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



        // Handle SIGNED_OUT event immediately without debounce
        if (event === 'SIGNED_OUT') {
          if (isMounted) {
            setSession(null);
            setUser(null);
            setLoading(false);
          }
          return;
        }

        // Handle other events immediately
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
      }
    );

    subscription = authListener.subscription;

    // Cleanup function
    return () => {
      isMounted = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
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
      setLoading(true);

      // Clear any existing auth state
      await supabase.auth.signOut({ scope: 'local' });

      // Perform the full sign out in the background
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error('Sign out error:', error);
      }
      router.push('/login');

    } catch (error) {
      console.error('Sign out error:', error);
      router.push('/login');
    } finally {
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