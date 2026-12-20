import { useEffect, useRef, useState } from 'react'
import AppIcon from './AppIcon'

function cameraError(cause: unknown) {
  if (cause instanceof DOMException) {
    switch (cause.name) {
      case 'NotAllowedError':
      case 'SecurityError':
        return 'Akses kamera ditolak. Izinkan kamera di pengaturan situs atau buka Lapor Pak langsung di browser perangkat.'
      case 'NotFoundError':
        return 'Kamera tidak terdeteksi pada perangkat ini.'
      case 'NotReadableError':
        return 'Kamera tidak bisa dibuka. Tutup aplikasi lain yang memakai kamera, lalu coba lagi.'
    }
  }
  return 'Kamera belum bisa dibuka. Tutup pratinjau lalu coba lagi.'
}

export default function ReportCamera({ onCapture, onDismiss }: {
  onCapture: (photo: File) => void
  onDismiss: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [ready, setReady] = useState(false)
  const [capturing, setCapturing] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    let stream: MediaStream | undefined
    dialog.current?.showModal()

    async function openCamera() {
      if (!window.isSecureContext) {
        setError('Buka Lapor Pak lewat HTTPS atau localhost agar browser bisa mengakses kamera.')
        return
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Browser ini belum mendukung akses kamera langsung. Coba buka Lapor Pak di browser perangkat.')
        return
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        })
        const preview = video.current
        if (cancelled || !preview) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        preview.srcObject = stream
        await preview.play()
      } catch (cause) {
        stream?.getTracks().forEach((track) => track.stop())
        if (!cancelled) setError(cameraError(cause))
      }
    }

    queueMicrotask(() => { if (!cancelled) void openCamera() })
    return () => {
      cancelled = true
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  function close() {
    dialog.current?.close()
    onDismiss()
  }

  async function capture() {
    const preview = video.current
    if (!preview || !preview.videoWidth || !preview.videoHeight || capturing) return
    setCapturing(true)
    try {
      const canvas = document.createElement('canvas')
      const scale = Math.min(1, 1920 / Math.max(preview.videoWidth, preview.videoHeight))
      canvas.width = Math.max(1, Math.round(preview.videoWidth * scale))
      canvas.height = Math.max(1, Math.round(preview.videoHeight * scale))
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas tidak tersedia.')
      context.drawImage(preview, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
      if (!dialog.current?.open) return
      if (!blob) throw new Error('Foto tidak tersedia.')
      onCapture(new File([blob], `foto-laporan-${Date.now()}.jpg`, { type: blob.type }))
      close()
    } catch {
      if (!dialog.current?.open) return
      setError('Foto belum tersimpan. Coba ambil lagi.')
      setCapturing(false)
    }
  }

  return <dialog ref={dialog} className="camera-dialog" aria-labelledby="camera-heading"
    onCancel={(event) => { event.preventDefault(); close() }}>
    <div className="camera-dialog-header">
      <h2 id="camera-heading">Kamera laporan</h2>
      <button type="button" className="round-action" aria-label="Tutup kamera" onClick={close}>
        <AppIcon name="close" />
      </button>
    </div>
    <video ref={video} autoPlay muted playsInline aria-label="Pratinjau kamera"
      onPlaying={() => setReady(true)} hidden={!ready} />
    {error && <p className="report-error" role="alert">{error}</p>}
    {!ready && !error && <p role="status">Izinkan akses kamera untuk melihat pratinjau.</p>}
    {ready && <button type="button" className="primary-action camera-shutter" onClick={() => void capture()}
      disabled={capturing}><AppIcon name="camera" />{capturing ? 'Menyimpan foto…' : 'Jepret foto'}</button>}
  </dialog>
}
