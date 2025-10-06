"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

function getTokensFromHash() {
  if (typeof window === "undefined") return {};
  
  // Get the full URL
  const url = new URL(window.location.href);
  
  // Check for tokens in both search params and hash
  const searchParams = new URLSearchParams(url.search);
  const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
  
  // Create a map of all parameters, with hash params taking precedence
  const params = new Map<string, string>();
  
  // First add search params
  searchParams.forEach((value, key) => {
    params.set(key, value);
  });
  
  // Then add/override with hash params
  hashParams.forEach((value, key) => {
    params.set(key, value);
  });
  
  // Convert to a plain object
  const result: Record<string, string | null> = {};
  params.forEach((value, key) => {
    result[key] = value;
  });
  
  return {
    access_token: result['access_token'] || result['#access_token'] || null,
    refresh_token: result['refresh_token'] || result['#refresh_token'] || null,
    type: result['type'] || null,
    expires_in: result['expires_in'] || null,
    token_type: result['token_type'] || null
  };
}

export default function SetPasswordPage() {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    let isMounted = true;
    
    async function authenticate() {
      try {
        console.log('1. Starting authentication...');
        setLoading(true);
        
        // Get tokens from URL
        const tokens = getTokensFromHash();
        console.log('2. Tokens from URL:', tokens);
        
        if (!tokens.access_token) {
          console.error('3. No access token found in URL');
          if (isMounted) {
            setTokenValid(false);
            setLoading(false);
          }
          return;
        }

        console.log('4. Signing out any existing session...');
        await supabase.auth.signOut();
        
        console.log('5. Setting session with token...');
        
        try {
          const { data, error } = await supabase.auth.setSession({
            access_token: tokens.access_token!,
            refresh_token: tokens.refresh_token || tokens.access_token!
          });

          console.log('6. Session set result:', { error, data });
          
          if (!isMounted) return;

          if (error) {
            throw error;
          } else if (data?.user) {
            console.log('8. User authenticated successfully:', data.user);
            setTokenValid(true);
            setErrorMessage(null);
            // Clear the URL to prevent token leakage
            window.history.replaceState({}, document.title, window.location.pathname);
          } else {
            throw new Error('No user data in session');
          }
        } catch (error: any) {
          console.error('7. Error setting session:', error);
          if (isMounted) {
            setTokenValid(false);
            setErrorMessage(
              error.message.includes('Invalid login credentials') ? 
              'This invite link is invalid or has expired. Please request a new one.' :
              'Failed to verify your invite. Please try again or contact support.'
            );
          }
        }
      } catch (error) {
        console.error('10. Authentication error:', error);
        if (isMounted) {
          setTokenValid(false);
        }
      } finally {
        if (isMounted) {
          console.log('11. Authentication process completed');
          setLoading(false);
        }
      }
    }

    authenticate();

    return () => {
      isMounted = false;
    };
  }, []);

  async function handleSetPassword() {
    if (!password) return alert("Enter a password");
    setLoading(true);

    const { data, error } = await supabase.auth.updateUser({ password });

    if (!error && data?.user) {
      await supabase
        .from("tenant_members")
        .update({
          status: "active",
          user_id: data.user.id,
        })
        .eq("email", data.user.email?.toLowerCase())
        .is("user_id", null); // only link if not already linked

      alert("Password set successfully!");
      await supabase.auth.signOut();
      router.push("/login");
    } else {
      alert(error?.message);
    }

    setLoading(false);
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mb-4"></div>
        <p className="text-gray-600 text-lg">Verifying your invite link...</p>
        <p className="text-sm text-gray-500 mt-2">Please wait while we set up your account.</p>
      </div>
    );
  }

  if (!tokenValid) {
    return (
      <div className="flex items-center justify-center h-screen px-4">
        <div className="bg-white shadow-md rounded-lg p-8 max-w-md w-full text-center">
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
            <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold mb-2 text-gray-900">
            Unable to verify your invite
          </h2>
          <p className="mb-6 text-gray-600">
            {errorMessage || 'The invite link is invalid or has expired.'}
          </p>
          <div className="space-y-3">
            <Button 
              onClick={() => window.location.reload()} 
              className="w-full"
              variant="outline"
            >
              Try Again
            </Button>
            <Button 
              onClick={() => router.push("/login")} 
              className="w-full"
            >
              Go to Login
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center h-screen px-4">
      <div className="bg-white shadow-md rounded-lg p-8 max-w-md w-full">
        <h1 className="text-2xl font-bold mb-6 text-center">
          Set Your Password
        </h1>
        <input
          type="password"
          placeholder="Enter new password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={loading}
          className="w-full border rounded-md px-4 py-2 mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        />
        <Button
          onClick={handleSetPassword}
          className="w-full"
          disabled={loading}
        >
          {loading ? "Saving..." : "Set Password"}
        </Button>
      </div>
    </div>
  );
}
