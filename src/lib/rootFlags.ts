// The text size on <html>: one attribute, data-text-size, set only here.
// Contrast has its own single writer (highContrast.ts).

export type TextSize = 'normal' | 'large' | 'gigantic'

export function applyTextSize(root: { dataset: DOMStringMap }, size: TextSize): void {
  root.dataset.textSize = size
  delete root.dataset.largeText // the old attribute, from before the three sizes
}
