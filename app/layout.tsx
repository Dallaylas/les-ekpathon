import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { BottomNav } from "@/components/bottom-nav";
import { OfflineBanner } from "@/components/offline-banner";
import { ServiceWorker } from "@/components/service-worker";
import { APP_DESCRIPTION, APP_NAME, APP_SHORT_NAME, THEME } from "@/lib/app-config";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_SHORT_NAME}` },
  description: APP_DESCRIPTION,
  applicationName: APP_NAME,
  // Lets iOS run the app full-screen from the home screen.
  appleWebApp: { capable: true, title: APP_SHORT_NAME, statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Draw under the notch / home indicator; the layout pads with safe-area insets.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME.light },
    { media: "(prefers-color-scheme: dark)", color: THEME.dark },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-dvh">
        <div className="mx-auto flex min-h-dvh max-w-md flex-col">
          <header className="sticky top-0 z-20 border-b border-black/10 bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur dark:border-white/15">
            <div className="flex h-14 items-center px-[max(1rem,env(safe-area-inset-left))]">
              <Link href="/" className="text-lg font-semibold">
                {APP_NAME}
              </Link>
            </div>
            <OfflineBanner />
          </header>

          {/* Bottom padding clears the fixed tab bar (4rem) plus the home indicator. */}
          <main className="flex-1 px-[max(1rem,env(safe-area-inset-left))] pt-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
            {children}
          </main>
        </div>

        <BottomNav />
        <ServiceWorker />
      </body>
    </html>
  );
}
