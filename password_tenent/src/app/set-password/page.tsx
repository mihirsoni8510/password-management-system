"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { activateMembershipAfterPassword, updatePasswordWithToken } from "@/actions/auth";

// Types
interface TokenResponse {
  access_token: string | null;
  refresh_token: string | null;
  type: string | null;
  expires_in: string | null;
  token_type: string | null;
}

interface AuthState {
  loading: boolean;
  tokenValid: boolean;
  errorMessage: string | null;
  tokens: TokenResponse | null;
}

// Constants
const ERROR_MESSAGES = {
  NO_TOKEN: 'No access token found. Please use a valid invite link.',
  INVALID_LINK: 'This invite link is invalid or has expired. Please request a new one.',
  SESSION_EXPIRED: 'Your session has expired. Please request a new invite link.',
  VERIFICATION_FAILED: 'Failed to verify your session. Please try again.',
  PASSWORD_REQUIRED: 'Please enter a password',
  TOKEN_MISSING: 'Invalid invite link: access token missing. Please request a new invite link.',
  REFRESH_TOKEN_REQUIRED: 'Password reset flow requires refresh token',
  AUTH_FAILED: 'Failed to authenticate with the provided token.',
  NO_USER_DATA: 'No user data returned from server password update',
  PASSWORD_UPDATE_FAILED: 'Failed to set password. Please try again.',
  NO_USER_AFTER_UPDATE: 'No user data returned after password update'
} as const;

const DEFAULT_TOKEN_RESPONSE: TokenResponse = {
  access_token: null,
  refresh_token: null,
  type: null,
  expires_in: null,
  token_type: null
};

// Utility functions
function getTokensFromHash(): TokenResponse {
  if (typeof window === "undefined") {
    return DEFAULT_TOKEN_RESPONSE;
  }

  try {
    const url = new URL(window.location.href);
    const searchParams = new URLSearchParams(url.search);
    const hash = window.location.hash.substring(1);
    const hashParams = new URLSearchParams(hash);

    if (searchParams.has('token') && searchParams.get('type') === 'invite') {
      return {
        access_token: searchParams.get('token'),
        refresh_token: null,
        type: 'invite',
        expires_in: null,
        token_type: 'bearer'
      };
    }

    return {
      access_token: hashParams.get('access_token') || searchParams.get('access_token') || searchParams.get('token'),
      refresh_token: hashParams.get('refresh_token') || searchParams.get('refresh_token'),
      type: searchParams.get('type') || hashParams.get('type'),
      expires_in: searchParams.get('expires_in') || hashParams.get('expires_in'),
      token_type: searchParams.get('token_type') || hashParams.get('token_type') || 'bearer'
    };
  } catch (error) {
    return DEFAULT_TOKEN_RESPONSE;
  }
}

function getErrorMessage(error: unknown, defaultMessage: string): string {
  if (!(error instanceof Error)) return defaultMessage;

  const message = error.message;
  if (message.includes('Invalid login credentials') ||
    message.includes('invalid_grant') ||
    message.includes('invalid token')) {
    return ERROR_MESSAGES.INVALID_LINK;
  }

  return `Failed to verify your invite: ${message}`;
}

// Custom hook for token management
function useTokens() {
  const [tokens, setTokens] = useState<TokenResponse | null>(null);

  const getTokens = useCallback(() => {
    return tokens || getTokensFromHash();
  }, [tokens]);

  const isInviteFlow = useMemo(() => {
    const currentTokens = getTokens();
    return currentTokens.type === 'invite';
  }, [getTokens]);

  return { tokens, setTokens, getTokens, isInviteFlow };
}

// UI Components
function LoadingScreen() {
  return (
    <div className="flex flex-col items-center justify-center h-screen bg-gray-50">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mb-4"></div>
      <p className="text-gray-600 text-lg">Verifying your invite link...</p>
      <p className="text-sm text-gray-500 mt-2">Please wait while we set up your account.</p>
    </div>
  );
}

function ErrorScreen({
  errorMessage,
  onRetry,
  onGoToLogin
}: {
  errorMessage: string | null;
  onRetry: () => void;
  onGoToLogin: () => void;
}) {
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
            onClick={onRetry}
            className="w-full"
            variant="outline"
          >
            Try Again
          </Button>
          <Button
            onClick={onGoToLogin}
            className="w-full"
          >
            Go to Login
          </Button>
        </div>
      </div>
    </div>
  );
}

function PasswordForm({
  password,
  onPasswordChange,
  onSubmit,
  loading,
  errorMessage
}: {
  password: string;
  onPasswordChange: (value: string) => void;
  onSubmit: () => void;
  loading: boolean;
  errorMessage: string | null;
}) {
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
              onChange={(e) => onPasswordChange(e.target.value)}
              className="w-104 px-4 py-2 mt-1 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              placeholder="Enter a strong password"
              disabled={loading}
            />
          </div>

          <Button
            onClick={onSubmit}
            className="w-104 py-2 text-white bg-blue-600 hover:bg-blue-700 focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            disabled={loading}
          >
            {loading ? 'Setting up...' : 'Set Password'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// Main component
export default function SetPasswordPage() {
  const [password, setPassword] = useState("");
  const [authState, setAuthState] = useState<AuthState>({
    loading: true,
    tokenValid: false,
    errorMessage: null,
    tokens: null
  });
  const { tokens, setTokens, getTokens, isInviteFlow } = useTokens();
  const router = useRouter();

  const updateAuthState = useCallback((updates: Partial<AuthState>) => {
    setAuthState(prev => ({ ...prev, ...updates }));
  }, []);

  const authenticate = useCallback(async () => {
    try {
      updateAuthState({ loading: true });

      const originalUrl = new URL(window.location.href);

      // Check for custom expiration from URL
      const expParam = originalUrl.searchParams.get('exp');
      if (expParam) {
        const expTime = parseInt(expParam, 10);
        if (!isNaN(expTime) && Date.now() > expTime) {
          updateAuthState({
            tokenValid: false,
            loading: false,
            errorMessage: ERROR_MESSAGES.INVALID_LINK
          });
          return;
        }
      }

      const urlTokens = getTokensFromHash();

      if (!urlTokens.access_token) {
        updateAuthState({
          tokenValid: false,
          loading: false,
          errorMessage: ERROR_MESSAGES.NO_TOKEN
        });
        return;
      }

      setTokens(urlTokens);
      await supabase.auth.signOut();

      try {
        const { data: { user }, error } = await supabase.auth.getUser(urlTokens.access_token);

        if (error) {
          updateAuthState({
            tokenValid: false,
            errorMessage: getErrorMessage(error, ERROR_MESSAGES.VERIFICATION_FAILED)
          });
        } else if (user) {
          updateAuthState({
            tokenValid: true,
            errorMessage: null
          });
          window.history.replaceState({}, document.title, originalUrl.toString());
        } else {
          throw new Error('No user data in token');
        }
      } catch (authError) {
        updateAuthState({
          tokenValid: false,
          errorMessage: ERROR_MESSAGES.VERIFICATION_FAILED
        });
      }
    } catch (error: unknown) {
      updateAuthState({
        tokenValid: false,
        errorMessage: getErrorMessage(error, 'Unknown error occurred')
      });
    } finally {
      updateAuthState({ loading: false });
    }
  }, [updateAuthState, setTokens]);

  const handleSetPassword = useCallback(async () => {
    if (!password) {
      updateAuthState({ errorMessage: ERROR_MESSAGES.PASSWORD_REQUIRED });
      return;
    }

    try {
      updateAuthState({ loading: true, errorMessage: null });

      const currentTokens = getTokens();
      const tokenToUse = currentTokens.access_token;
      const refreshToUse = currentTokens.refresh_token;

      if (!tokenToUse) {
        updateAuthState({ errorMessage: ERROR_MESSAGES.TOKEN_MISSING });
        return;
      }

      const { data: { user: verifiedUser }, error: verifyError } =
        await supabase.auth.getUser(tokenToUse);

      if (verifyError || !verifiedUser) {
        const errorMsg = verifyError?.message || ERROR_MESSAGES.SESSION_EXPIRED;
        throw new Error(errorMsg);
      }

      if (!isInviteFlow) {
        if (!refreshToUse) {
          throw new Error(ERROR_MESSAGES.REFRESH_TOKEN_REQUIRED);
        }

        const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
          access_token: tokenToUse,
          refresh_token: refreshToUse
        });

        if (sessionError || !sessionData?.session) {
          const errorMsg = sessionError?.message || ERROR_MESSAGES.AUTH_FAILED;
          throw new Error(errorMsg);
        }
      }

      if (isInviteFlow) {
        const serverResult = await updatePasswordWithToken(tokenToUse, password);

        if (serverResult.error) {
          throw new Error(serverResult.error);
        }

        if (!serverResult.user) {
          throw new Error(ERROR_MESSAGES.NO_USER_DATA);
        }
      } else {
        const { data, error } = await supabase.auth.updateUser({
          password,
          data: { status: 'active' }
        });

        if (error) {
          throw error;
        }

        if (!data?.user) {
          throw new Error(ERROR_MESSAGES.NO_USER_AFTER_UPDATE);
        }
      }

      const activateRes = await activateMembershipAfterPassword(tokenToUse);
      if (activateRes?.error) {
        throw new Error(activateRes.error);
      }

      router.push('/login');

    } catch (error: unknown) {
      updateAuthState({
        errorMessage: error instanceof Error ? error.message : ERROR_MESSAGES.PASSWORD_UPDATE_FAILED
      });
    } finally {
      updateAuthState({ loading: false });
    }
  }, [password, getTokens, isInviteFlow, updateAuthState, router]);

  const handleRetry = useCallback(() => window.location.reload(), []);
  const handleGoToLogin = useCallback(() => router.push("/login"), [router]);

  useEffect(() => {
    authenticate();
  }, [authenticate]);

  if (authState.loading) {
    return <LoadingScreen />;
  }

  if (!authState.tokenValid) {
    return (
      <ErrorScreen
        errorMessage={authState.errorMessage}
        onRetry={handleRetry}
        onGoToLogin={handleGoToLogin}
      />
    );
  }

  return (
    <PasswordForm
      password={password}
      onPasswordChange={setPassword}
      onSubmit={handleSetPassword}
      loading={authState.loading}
      errorMessage={authState.errorMessage}
    />
  );
}
