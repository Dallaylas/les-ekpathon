export const HIGH_CONTRAST_ATTR = "data-high-contrast";

export function applyHighContrastToDocument(enabled: boolean): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;

  if (enabled) {
    root.setAttribute(HIGH_CONTRAST_ATTR, "true");
    root.classList.add("hc-enabled");
  } else {
    root.removeAttribute(HIGH_CONTRAST_ATTR);
    root.classList.remove("hc-enabled");
  }
}

export function isHighContrastActive(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.getAttribute(HIGH_CONTRAST_ATTR) === "true";
}