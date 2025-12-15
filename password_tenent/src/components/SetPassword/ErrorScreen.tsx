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