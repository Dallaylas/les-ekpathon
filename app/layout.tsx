import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Les (Ekpathon)",
  description: "Hackathon project built with Next.js and Supabase.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <header className="border-b border-black/10 dark:border-white/15">
          <nav className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
            <Link href="/" className="text-lg font-semibold">
              Les (Ekpathon)
            </Link>
            <div className="flex gap-4 text-sm">
              <Link href="/about">About</Link>
              <Link href="/dashboard">Dashboard</Link>
              <Link href="/items">Items</Link>
            </div>
          </nav>
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-10">
          {children}
        </main>

        <footer className="border-t border-black/10 dark:border-white/15">
          <div className="mx-auto max-w-4xl px-6 py-4 text-sm opacity-70">
            Les (Ekpathon) · Hackathon project
          </div>
        </footer>
      </body>
    </html>
  );
}
