import { Button } from "../ui/button";

export function PasswordForm({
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
    <div className="flex items-center justify-center min-h-screen bg-gray-50 px-4 py-8">
      <div className="w-full max-w-md p-6 sm:p-8 space-y-6 bg-white rounded-xl shadow-lg border border-gray-100">
        <div className="text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">Set Your Password</h2>
          <p className="mt-2 text-gray-600">Please create a secure password for your account</p>
        </div>

        <div className="space-y-4">
          {errorMessage && (
            <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg animate-in fade-in slide-in-from-top-1">
              {errorMessage}
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="password" className="block text-sm font-medium text-gray-700">
              New Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none"
              placeholder="Enter a strong password"
              disabled={loading}
            />
          </div>

          <Button
            onClick={onSubmit}
            className="w-full py-6 text-white bg-blue-600 hover:bg-blue-700 focus:ring-4 focus:ring-blue-500/20 focus:outline-none transition-all rounded-lg font-semibold"
            disabled={loading}
          >
            {loading ? 'Setting up...' : 'Set Password'}
          </Button>
        </div>
      </div>
    </div>
  );
}
