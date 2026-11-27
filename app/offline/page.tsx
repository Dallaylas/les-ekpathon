import type { Metadata } from "next";

export const metadata: Metadata = { title: "Offline" };

// Shown by the service worker (public/sw.js) when a page can't load.
export default function OfflinePage() {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <h1 className="text-2xl font-bold">You&apos;re offline</h1>
      <p className="opacity-80">Check your connection, then pull down or reopen the app.</p>
    </div>
  );
}
