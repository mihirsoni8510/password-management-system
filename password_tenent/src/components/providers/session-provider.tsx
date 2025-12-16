'use client';

import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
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

  const signOut = useCallback(async () => {
    try {
      setIsLoggingOut(true);
      setSession(null);
      setUser(null);
      setLoading(true);

      await supabase.auth.signOut({ scope: 'local' });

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
  }, [router]);


  useEffect(() => {
    let isMounted = true;
    let subscription: { unsubscribe: () => void } | null = null;

    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'visible') {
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
              setLoading(false); 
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

    document.addEventListener('visibilitychange', handleVisibilityChange);

    getInitialSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event, currentSession) => {
        if (!isMounted) return;



        if (event === 'SIGNED_OUT') {
          if (isMounted) {
            setSession(null);
            setUser(null);
            setLoading(false);
          }
          return;
        }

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

    return () => {
      isMounted = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (subscription) subscription.unsubscribe();
    };
  }, [router]);

  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel(`user_tracking_${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'tenant_members',
          filter: `user_id=eq.${user.id}`,
        },
        async () => {
          await new Promise(resolve => setTimeout(resolve, 2000));
          
          try {
            const { data, error } = await supabase.auth.getUser();
            
            if (error || !data.user) {
              await signOut();
            }
          } catch (e) {
            console.error("Error checking user status:", e);
            await signOut();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, signOut]);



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