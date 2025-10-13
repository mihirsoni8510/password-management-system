'use client';

import { GeistProvider, CssBaseline } from '@geist-ui/core';

export function GeistProviderWrapper({ children }: { children: React.ReactNode }) {
  return (
    <GeistProvider>
      <CssBaseline />
      {children}
    </GeistProvider>
  );
}
