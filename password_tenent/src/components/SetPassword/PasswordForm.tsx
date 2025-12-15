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
