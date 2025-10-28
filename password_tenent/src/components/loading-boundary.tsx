'use client';

import { useSession } from '@/components/providers/session-provider';
import { ReactNode } from 'react';

interface LoadingBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

export function LoadingBoundary({ children, fallback }: LoadingBoundaryProps) {
  const { loading } = useSession();

  if (loading) {
    return fallback || <GlobalLoadingSpinner />;
  }

  return <>{children}</>;
}

function GlobalLoadingSpinner() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center space-y-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        <div className="text-sm text-muted-foreground">Loading your session...</div>
      </div>
    </div>
  );
}

// Enhanced loading spinner for pages
export function PageLoadingSpinner({ message = "Loading..." }: { message?: string }) {
  return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="flex flex-col items-center space-y-4">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        <div className="text-sm text-muted-foreground">{message}</div>
      </div>
    </div>
  );
}
