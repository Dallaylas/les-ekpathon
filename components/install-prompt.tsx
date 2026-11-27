"use client";

import { useEffect, useState } from "react";

// Chromium-only event; not in the DOM typings.
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/**
 * "Add to home screen" card. Android/Chrome gets a real install button;
 * iOS Safari gets instructions (Apple offers no install API). Hidden once
 * the app is running installed.
 */
export function InstallPrompt() {
  const [mode, setMode] = useState<"hidden" | "ios" | "button">("hidden");
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in navigator && (navigator as { standalone?: boolean }).standalone);
    if (standalone) return;

    const isIOS =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    // Reading browser-only APIs has to happen after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isIOS) setMode("ios");

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setMode("button");
    };
    const onInstalled = () => setMode("hidden");
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (mode === "hidden") return null;

  return (
    <div className="rounded-2xl border border-black/10 p-4 dark:border-white/15">
      <p className="font-semibold">Install the app</p>
      {mode === "ios" ? (
        <p className="mt-1 text-sm opacity-80">
          Tap <ShareGlyph /> <strong>Share</strong> in Safari, then{" "}
          <strong>Add to Home Screen</strong>.
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm opacity-80">
            Add it to your home screen for full-screen, app-like use.
          </p>
          <button
            type="button"
            onClick={async () => {
              if (!deferred) return;
              await deferred.prompt();
              await deferred.userChoice;
              setDeferred(null);
              setMode("hidden");
            }}
            className="mt-3 h-11 w-full rounded-xl bg-foreground font-medium text-background active:opacity-80"
          >
            Install
          </button>
        </>
      )}
    </div>
  );
}

function ShareGlyph() {
  return (
    <svg
      className="inline -mt-1"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}
