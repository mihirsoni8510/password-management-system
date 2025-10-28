// app/layout.tsx
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/navbar";
import { Providers } from "./providers";
import { GeistProviderWrapper } from "@/components/providers/geist-provider";
import { LoadingBoundary } from "@/components/loading-boundary";
import { Toaster } from "@/components/ui/sonner";

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

// Use system fonts for monospace as fallback
const systemMono = {
  variable: '--font-mono',
  style: {
    fontFamily: 'ui-monospace, SFMono-Regular, "SF Mono", Consolas, "Liberation Mono", Menlo, monospace'
  }
};

export const metadata: Metadata = {
  title: "My App",
  description: "Admin Dashboard with Supabase + React Query",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${systemMono.variable} font-sans`} style={inter.style}>
        <Providers>
          <GeistProviderWrapper>
            <LoadingBoundary>
              <div className="min-h-screen bg-background">
                <Navbar />
                <main className="container mx-auto px-4 py-8">
                  {children}
                </main>
              </div>
            </LoadingBoundary>
          </GeistProviderWrapper>
        </Providers>
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
