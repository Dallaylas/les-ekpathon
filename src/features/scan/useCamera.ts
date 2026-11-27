import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

export type CameraState = 'idle' | 'starting' | 'live' | 'denied' | 'unavailable' | 'error'

function subscribeVisibility(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange)
  return () => document.removeEventListener('visibilitychange', onChange)
}

/** False while the app is in the background, so the camera can be released. */
function usePageVisible() {
  return useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState === 'visible',
    () => true,
  )
}

/**
 * Runs the rear camera into a <video> while `active` is true and the app is
 * in the foreground; stops every track otherwise, so the camera light goes off.
 * Needs HTTPS (or localhost).
 */
export function useCamera(active: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [attempt, setAttempt] = useState(0)
  const visible = usePageVisible()
  const on = active && visible
  const supported = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

  // Each start attempt is a session; an outcome counts only for its own session.
  const session = `${on}-${attempt}`
  const [outcome, setOutcome] = useState<{ session: string; state: CameraState } | null>(null)
  const state: CameraState = !on
    ? 'idle'
    : !supported
      ? 'unavailable'
      : outcome?.session === session
        ? outcome.state
        : 'starting'

  useEffect(() => {
    if (!on || !supported) return

    let stream: MediaStream | undefined
    let cancelled = false
    const setState = (next: CameraState) => setOutcome({ session, state: next })

    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } },
        audio: false,
      })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((track) => track.stop())
          return
        }
        stream = s
        const video = videoRef.current
        if (video) {
          video.srcObject = s
          video.play().catch(() => {})
        }
        setState('live')
      })
      .catch((error: unknown) => {
        if (cancelled) return
        const name = error instanceof DOMException ? error.name : ''
        if (name === 'NotAllowedError' || name === 'SecurityError') setState('denied')
        else if (name === 'NotFoundError' || name === 'OverconstrainedError') setState('unavailable')
        else setState('error')
      })

    const video = videoRef.current
    return () => {
      cancelled = true
      stream?.getTracks().forEach((track) => track.stop())
      if (video) video.srcObject = null
    }
  }, [on, supported, session])

  /** Grabs the current frame as a JPEG, or null if the camera is not live. */
  function capture(): Promise<Blob | null> {
    const video = videoRef.current
    if (state !== 'live' || !video || !video.videoWidth) return Promise.resolve(null)
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')?.drawImage(video, 0, 0)
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
  }

  return { videoRef, state, capture, retry: () => setAttempt((n) => n + 1) }
}
