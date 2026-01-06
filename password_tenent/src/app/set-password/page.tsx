"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { activateMembershipAfterPassword, updatePasswordWithToken } from "@/actions/auth";
import { AuthState, TokenResponse } from "@/types/types";
import { PasswordForm } from "@/components/SetPassword/PasswordForm";
import { ErrorScreen } from "@/components/SetPassword/ErrorScreen";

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
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50 px-4">
      <div className="flex flex-col items-center max-w-sm w-full bg-white p-8 rounded-2xl shadow-xl border border-gray-100 animate-in fade-in duration-500">
        <div className="relative mb-6">
          <div className="h-16 w-16 rounded-full border-4 border-blue-50 border-t-blue-600 animate-spin"></div>
        </div>
        <h2 className="text-xl font-bold text-gray-900 tracking-tight">Verifying your invite</h2>
        <p className="text-gray-500 text-center mt-2 leading-relaxed">Please wait while we set up your secure account.</p>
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
  const { setTokens, getTokens, isInviteFlow } = useTokens();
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
