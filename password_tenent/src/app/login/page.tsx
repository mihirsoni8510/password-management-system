'use client';

import { useState } from 'react';
import { signInWithPassword } from '@/actions/auth';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('Signing in...');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setLoadingMessage('Signing in...');

    try {
      const result = await signInWithPassword(email, password);

      if (result.error) {
        setError(result.error);
        setLoading(false);
        return;
      }

      // Use window.location.href to force full page reload and session refresh
      if (result.role === 'super_admin') {
        window.location.href = '/superadmin';
      } else if (result.role === 'unassigned') {
        window.location.href = '/dashboard';
      } else {
        window.location.href = result.tenantId ? `/dashboard/${result.tenantId}` : '/dashboard';
      }
    } catch (err) {
      console.error('Login error:', err);
      setError('An unexpected error occurred during login');
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-[90dvh] items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          <div className="text-sm text-muted-foreground">{loadingMessage}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[90dvh] items-center justify-center bg-gray-50 px-4 sm:px-4 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
            Sign in to your account
          </h2>
        </div>
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="border border-gray-300 rounded-md overflow-hidden">
            <div>
              <label htmlFor="email-address" className="sr-only">
                Email address
              </label>
              <input
                id="email-address"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="appearance-none relative block w-full px-3 py-2 placeholder-gray-500 text-gray-900 focus:outline-none focus:z-10 sm:text-sm border-b border-gray-200"
                placeholder="Email address"
              />
            </div>
            <div>
              <label htmlFor="password" className="sr-only">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="appearance-none relative block w-full px-3 py-2 placeholder-gray-500 text-gray-900 focus:outline-none focus:z-10 sm:text-sm"
                placeholder="Password"
              />
            </div>
          </div>

          {error && (
            <div className="text-red-500 text-sm text-center">{error}</div>
          )}

          <div>
            <button
              type="submit"
              className="group relative w-full flex justify-center py-2 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              Sign in
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}