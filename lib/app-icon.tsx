import { ImageResponse } from "next/og";
import { ICON_LETTER, THEME } from "@/lib/app-config";

/**
 * Placeholder app icon, drawn in code so the template needs no image files.
 * Replace with a real PNG in public/ (and point app/manifest.ts at it) once
 * you have a logo.
 *
 * `maskable` keeps the letter inside the central safe zone, since Android
 * crops maskable icons to circles, squircles, etc.
 */
export function appIcon(size: number, { maskable = false } = {}) {
  const fontSize = Math.round(size * (maskable ? 0.42 : 0.6));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: THEME.brand,
          color: THEME.brandText,
          fontSize,
          fontWeight: 700,
          borderRadius: maskable ? 0 : Math.round(size * 0.22),
        }}
      >
        {ICON_LETTER}
      </div>
    ),
    { width: size, height: size },
  );
}
