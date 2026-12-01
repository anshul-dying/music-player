import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { GoogleAnalytics } from "@next/third-parties/google";
import { ThemeProviderClient } from "../components/ThemeProviderClient";
import { QueryProvider } from "../components/providers/QueryProvider";
import { PersistentAppShell } from "../components/layout/PersistentAppShell";
import { PwaRegister } from "../components/PwaRegister";
import { ErrorBoundary } from "../components/ErrorBoundary";
import "./globals.css";
import "katex/dist/katex.min.css";

export const metadata: Metadata = {
  title: {
    default: "GaneGan — Ad-Free Music Streaming",
    template: "%s · GaneGan",
  },
  description: "Ad-free music streaming with Apple Music aesthetics and your personal library.",
  referrer: 'no-referrer',
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "GaneGan",
  },
};

export const viewport: Viewport = {
  themeColor: "#141416",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark" data-theme="dark" suppressHydrationWarning>
      <body className="min-h-dvh bg-canvas text-text-primary antialiased">
        <ThemeProviderClient>
          <QueryProvider>
            <PwaRegister />
            <Suspense fallback={null}>
              <PersistentAppShell>
                <ErrorBoundary>{children}</ErrorBoundary>
              </PersistentAppShell>
            </Suspense>
          </QueryProvider>
        </ThemeProviderClient>
      </body>
      {process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID && (
        <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID} />
      )}
    </html>
  );
}
