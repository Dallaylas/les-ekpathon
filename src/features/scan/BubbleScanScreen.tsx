import { useEffect } from 'react'
import { navigate, navigateBack } from '../../routing/useRoute'
import { AssistantScan } from '../agent/AssistantParts'
import { SCAN_ROUTE, bubbleScan } from './scanRequest'

/**
 * #scan: the full scan page, opened by the assistant bubble. On found,
 * "search instead", a camera failure or Back, it gives the outcome to the
 * bubble and goes back, where the assistant panel is open again.
 * Opened with nothing waiting (e.g. a reload), it goes home.
 */
export function BubbleScanScreen() {
  const waiting = bubbleScan.pending()

  useEffect(() => {
    if (!waiting) navigate('medicines', { replace: true })
    // Left by the browser's Back (or any navigation): the scan is cancelled.
    // Checked after the fact, so React's development re-mount does not cancel it.
    return () => {
      window.setTimeout(() => {
        if (window.location.hash !== `#${SCAN_ROUTE}`) bubbleScan.finish({ status: 'cancelled' })
      }, 0)
    }
  }, [waiting])

  if (!waiting) return null
  return (
    <AssistantScan
      onClose={(outcome) => {
        bubbleScan.finish(outcome)
        navigateBack()
      }}
    />
  )
}
