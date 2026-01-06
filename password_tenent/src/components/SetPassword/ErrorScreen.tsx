import { Button } from "../ui/button";

export function ErrorScreen({
  errorMessage,
  onRetry,
  onGoToLogin
}: {
  errorMessage: string | null;
  onRetry: () => void;
  onGoToLogin: () => void;
}) {
  return (
    <div className="flex items-center justify-center min-h-screen px-4 py-8 bg-gray-50">
      <div className="bg-white shadow-xl border border-gray-100 rounded-2xl p-6 sm:p-10 max-w-md w-full text-center transition-all animate-in zoom-in-95 duration-300">
        <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-red-50 border border-red-100 mb-6 group hover:scale-110 transition-transform">
          <svg className="h-8 w-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold mb-3 text-gray-900 tracking-tight">
          Unable to verify your invite
        </h2>
        <p className="mb-8 text-gray-600 leading-relaxed">
          {errorMessage || 'The invite link is invalid or has expired.'}
        </p>
        <div className="space-y-4">
          <Button
            onClick={onRetry}
            className="w-full py-6 font-semibold transition-all"
            variant="outline"
          >
            Try Again
          </Button>
          <Button
            onClick={onGoToLogin}
            className="w-full py-6 bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-lg shadow-blue-500/20 transition-all"
          >
            Go to Login
          </Button>
        </div>
      </div>
    </div>
  );
}