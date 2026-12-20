import { useCallback, useEffect, useRef, useState } from 'react'

const sessionKey = 'lapor-pak:splash-seen'
const splashVersion = '2'
const videoUrl = `${import.meta.env.BASE_URL}branding/lapor-pak-splash.mp4?v=${splashVersion}`

function shouldShowSplash() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  try {
    return sessionStorage.getItem(sessionKey) !== splashVersion
  } catch {
    return true
  }
}

export default function SplashVideo() {
  const [visible, setVisible] = useState(shouldShowSplash)
  const dialog = useRef<HTMLDialogElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const startupTimer = useRef<number | undefined>(undefined)

  const dismiss = useCallback(() => {
    video.current?.pause()
    dialog.current?.close()
    try {
      sessionStorage.setItem(sessionKey, splashVersion)
    } catch {
      // Playback still ends if this browser disables session storage.
    }
    setVisible(false)
  }, [])

  useEffect(() => {
    if (!visible) return
    const player = video.current
    if (!player) return
    let cancelled = false
    dialog.current?.showModal()
    player.muted = true
    startupTimer.current = window.setTimeout(dismiss, 3000)
    const maximumTimer = window.setTimeout(dismiss, 12000)
    void player.play().catch(() => { if (!cancelled) dismiss() })
    return () => {
      cancelled = true
      window.clearTimeout(startupTimer.current)
      window.clearTimeout(maximumTimer)
    }
  }, [visible, dismiss])

  if (!visible) return null

  return <dialog ref={dialog} className="splash-screen" aria-label="Pembuka Lapor Pak"
    onCancel={(event) => { event.preventDefault(); dismiss() }}>
    <video ref={video} src={videoUrl} muted playsInline preload="auto" aria-hidden="true"
      onPlaying={() => window.clearTimeout(startupTimer.current)} onEnded={dismiss} onError={dismiss} />
    <button className="splash-skip" type="button" onClick={dismiss}>Lewati</button>
  </dialog>
}
