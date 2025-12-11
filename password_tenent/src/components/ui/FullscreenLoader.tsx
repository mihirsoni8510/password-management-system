interface FullscreenLoaderProps {
  message?: string;
  variant?: 'default' | 'skeleton';
}

export function FullscreenLoader({ 
  message = "Loading...", 
  variant = 'default' 
}: FullscreenLoaderProps) {
  if (variant === 'skeleton') {
    return (
      <div className="p-6 space-y-6 animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-48"></div>
        <div className="h-6 bg-gray-200 rounded w-32"></div>
        <div className="space-y-3">
          <div className="h-32 bg-gray-200 rounded"></div>
          <div className="h-32 bg-gray-200 rounded"></div>
          <div className="h-32 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-white z-50 flex items-center justify-center">
      <div className="flex flex-col items-center space-y-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        <div className="text-sm text-muted-foreground">{message}</div>
      </div>
    </div>
  );
}

// Skeleton variant for project details page
export function ProjectDetailsLoader() {
  return (
    <div className="p-6 space-y-6 animate-pulse">
      <div className="h-8 bg-gray-200 rounded w-64"></div>
      <div className="border p-3 rounded space-y-2">
        <div className="h-6 bg-gray-200 rounded w-32"></div>
        <div className="h-4 bg-gray-200 rounded w-48"></div>
        <div className="h-4 bg-gray-200 rounded w-48"></div>
      </div>
      <div className="space-y-3">
        <div className="h-6 bg-gray-200 rounded w-40"></div>
        <div className="h-64 bg-gray-200 rounded"></div>
      </div>
    </div>
  );
}
