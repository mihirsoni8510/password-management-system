"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface TokenResponse {
  access_token: string | null;
  refresh_token: string | null;
  type: string | null;
  expires_in: string | null;
  token_type: string | null;
}
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { activateMembershipAfterPassword, signInWithPassword, updatePasswordWithToken } from "@/actions/auth";

function getTokensFromHash(): TokenResponse {
  if (typeof window === "undefined") {
    return {
      access_token: null,
      refresh_token: null,
      type: null,
      expires_in: null,
      token_type: null
    };
  }
  
  try {
    
    // Get URL and search parameters
    const url = new URL(window.location.href);
    const searchParams = new URLSearchParams(url.search);
    
    // Get hash parameters if they exist
    const hash = window.location.hash.substring(1);
    const hashParams = new URLSearchParams(hash);
  
    // For invite flow, we expect token and type in the search params
    if (searchParams.has('token') && searchParams.get('type') === 'invite') {
      return {
        access_token: searchParams.get('token'),
        refresh_token: null,
        type: 'invite',
        expires_in: null,
        token_type: 'bearer'
      };
    }
    
    // For recovery flow (handles both hash and search params)
    // Supabase invite/reset links put tokens in the hash: #access_token=...&refresh_token=...
    // We read from hash first, then fall back to search params.
    const accessToken = 
      hashParams.get('access_token') ||
      searchParams.get('access_token') || 
      searchParams.get('token') || 
      null;
      
    const refreshToken = 
      hashParams.get('refresh_token') ||
      searchParams.get('refresh_token') || 
      null;
      
    const type = 
      searchParams.get('type') || 
      hashParams.get('type') || 
      null;
      
    const expiresIn = 
      searchParams.get('expires_in') || 
      hashParams.get('expires_in') || 
      null;
      
    const tokenType = 
      searchParams.get('token_type') || 
      hashParams.get('token_type') || 
      'bearer';
      
    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      type: type,
      expires_in: expiresIn,
      token_type: tokenType
    };
    
  } catch (error) {
    return {
      access_token: null,
      refresh_token: null,
      type: null,
      expires_in: null,
      token_type: null
    };
  }
}

export default function SetPasswordPage() {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [tokens, setTokens] = useState<TokenResponse | null>(null);
  const router = useRouter();

  useEffect(() => {
    let isMounted = true;

    async function authenticate() {
      try {
       
        setLoading(true);
        
        // Store the current URL before any modifications
        const originalUrl = new URL(window.location.href);
        
        // Get tokens from URL
        const urlTokens = getTokensFromHash();
        
        if (!urlTokens.access_token) {
          if (isMounted) {
            setTokenValid(false);
            setLoading(false);
            setErrorMessage('No access token found. Please use a valid invite link.');
          }
          return;
        }
        
        // Store tokens in state for later use
        setTokens(urlTokens);

        // Clear any existing session first
        await supabase.auth.signOut();
        
        // For password reset flow, we don't need to set a session
        // Just verify the token is valid and show the password form
        
        try {
          // Use the token directly from URL parameters
          const { data: { user }, error } = await supabase.auth.getUser(urlTokens.access_token);
          
          
          if (isMounted) {
            if (error) {
              setTokenValid(false);
              setErrorMessage(
                error.message.includes('Invalid login credentials') || 
                error.message.includes('invalid_grant') ||
                error.message.includes('invalid token') ?
                'This invite link is invalid or has expired. Please request a new one.' :
                `Failed to verify your invite: ${error instanceof Error ? error.message : 'Unknown error'}`
              );
            } else if (user) {
              setTokenValid(true);
              setErrorMessage(null);
              // Keep URL intact (tokens are also saved in state) so form can proceed
              window.history.replaceState({}, document.title, originalUrl.toString());
            } else {
              throw new Error('No user data in token');
            }
          }
        } catch (authError) {
          if (isMounted) {
            setTokenValid(false);
            setErrorMessage('Failed to verify your session. Please try again.');
          }
        }
      } catch (error: unknown) {
        if (isMounted) {
          setTokenValid(false);
          setErrorMessage(
            (error instanceof Error && error.message.includes('Invalid login credentials')) || 
            (error instanceof Error && error.message.includes('invalid_grant')) ||
            (error instanceof Error && error.message.includes('invalid token')) ?
            'This invite link is invalid or has expired. Please request a new one.' :
            `Failed to verify your invite: ${error instanceof Error ? error.message : 'Unknown error occurred'}`
          );
        }
      } finally {
        if (isMounted) {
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
    
    if (!password) {
      setErrorMessage('Please enter a password');
      return;
    }
    
    try {
      // Get the token directly from URL as a fallback
      const urlTokens = getTokensFromHash();
      
      const tokenToUse = tokens?.access_token || urlTokens.access_token;
      const refreshToUse = tokens?.refresh_token || urlTokens.refresh_token;
      
      if (!tokenToUse) {
        const errorMsg = 'Invalid invite link: access token missing. Please request a new invite link.';
        setErrorMessage(errorMsg);
        return;
      }
      
      // Check if this is an invite flow (which typically doesn't have refresh token)
      const isInviteFlow = tokens?.type === 'invite' || urlTokens.type === 'invite';
      
      setLoading(true);
      setErrorMessage(null);
      
      // First, verify the token is still valid
      const { data: { user: verifiedUser }, error: verifyError } = 
        await supabase.auth.getUser(tokenToUse);

      
      if (verifyError || !verifiedUser) {
        const errorMsg = verifyError?.message || 'Your session has expired. Please request a new invite link.';
        throw new Error(errorMsg);
      }
      
      // For invite flows, we don't need to set session since we only have access token
      // For password reset flows, we need both tokens to set session
      if (isInviteFlow) {
        // We already verified the token above, so we can proceed directly to password update
      } else {
        
        if (!refreshToUse) {
          throw new Error('Password reset flow requires refresh token');
        }
        
        // IMPORTANT: setSession requires both access_token and refresh_token
        const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
          access_token: tokenToUse,
          refresh_token: refreshToUse
        });
         
        
        if (sessionError || !sessionData?.session) {
          const errorMsg = sessionError?.message || 'Failed to authenticate with the provided token.';
          throw new Error(errorMsg);
        }
      }
      
      let updatedEmail: string | undefined;
      
      try {
        if (isInviteFlow) {
          // For invite flows, use server action since we don't have a proper session
          const serverResult = await updatePasswordWithToken(tokenToUse, password);
          
          if (serverResult.error) {
            throw new Error(serverResult.error);
          }
          
          if (!serverResult.user) {
            throw new Error('No user data returned from server password update');
          }
          
          updatedEmail = serverResult.user.email ?? undefined;
        } else {
          // For password reset flows, use client method since we have a session
          const updateResult = await supabase.auth.updateUser({ 
            password: password 
          });
          
          
          const { data, error } = updateResult;
          
          if (error) {
            throw error;
          }
          
          if (!data?.user) {
            const errorMsg = 'No user data returned after password update';
            throw new Error(errorMsg);
          }
          updatedEmail = data.user.email ?? undefined;
        }
        
        // 6.1 Link membership and set status active using service role
        const activateRes = await activateMembershipAfterPassword(tokenToUse);
        if (activateRes?.error) {
          throw new Error(activateRes.error);
        }
      } catch (error) {
        const updateError = error as Error;
        throw updateError;
      }

     
      router.push('/login');
      
    } catch (error: unknown) {
      
      setErrorMessage(error instanceof Error ? error.message : 'Failed to set password. Please try again.');
    } finally {
      setLoading(false);
    }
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
    <div className="flex items-center justify-center min-h-screen bg-gray-50 px-4">
      <div className="w-full max-w-md p-8 space-y-6 bg-white rounded-lg shadow-md">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900">Set Your Password</h2>
          <p className="mt-2 text-gray-600">Please create a secure password for your account</p>
        </div>
        
        <div className="space-y-4">
          {errorMessage && (
            <div className="p-3 text-sm text-red-700 bg-red-100 rounded-md">
              {errorMessage}
            </div>
          )}
          
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700">
              New Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 mt-1 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              placeholder="Enter a strong password"
              disabled={loading}
            />
          </div>

          <Button
            onClick={handleSetPassword}
            className="w-full py-2 text-white bg-blue-600 hover:bg-blue-700 focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            disabled={loading}
          >
            {loading ? 'Setting up...' : 'Set Password'}
          </Button>
        </div>
      </div>
    </div>
  );
}
