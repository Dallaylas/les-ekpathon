// The "Μεγάλα γράμματα" switch on <html>. It touches only data-large-text:
// contrast has its own single writer (highContrast.ts).

export function applyLargeText(root: { dataset: DOMStringMap }, on: boolean): void {
  if (on) root.dataset.largeText = ''
  else delete root.dataset.largeText
}
