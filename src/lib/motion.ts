/**
 * True when movement should be avoided: the system's reduced-motion setting,
 * or an attention need in the saved profile (data-need-attention on <html>).
 */
export function reducedMotion(): boolean {
  return (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    'needAttention' in document.documentElement.dataset
  )
}
