'use client'

import { useEffect, useRef, useState } from 'react'
import { Camera, ImagePlus, RefreshCw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { compressImage } from '@/lib/image'

const MAX_FILE_MB = 15

function isMobileDevice() {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
}

// Ventana con la cámara de la computadora (webcam). En celular se usa la cámara nativa del teléfono.
export function CameraDialog({ open, onClose, onCapture }: { open: boolean; onClose: () => void; onCapture: (dataUrl: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState('')
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!open) return
    let stream: MediaStream | null = null
    let cancelled = false
    setReady(false)
    setError('')
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false })
      .then((media) => {
        if (cancelled) { media.getTracks().forEach((track) => track.stop()); return }
        stream = media
        if (videoRef.current) {
          videoRef.current.srcObject = media
          void videoRef.current.play().then(() => setReady(true)).catch(() => setReady(true))
        }
      })
      .catch(() => setError('No se pudo abrir la cámara. Revisa que el navegador tenga permiso para usarla o sube la foto desde tus archivos.'))
    return () => {
      cancelled = true
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [open, facing])

  function capture() {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const scale = Math.min(1, 1400 / Math.max(video.videoWidth, video.videoHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height)
    onCapture(canvas.toDataURL('image/jpeg', 0.82))
    onClose()
  }

  if (!open) return null
  return (
    <div className="terms-overlay" role="dialog" aria-modal="true" aria-label="Tomar foto" onClick={onClose}>
      <div className="camera-dialog" onClick={(event) => event.stopPropagation()}>
        <button className="terms-close" onClick={onClose} aria-label="Cerrar cámara"><X size={18} /></button>
        <p className="eyebrow">TOMAR FOTO</p>
        <div className="camera-frame">
          {error ? <p className="camera-error">{error}</p> : <video ref={videoRef} playsInline muted />}
        </div>
        <div className="camera-actions">
          <Button variant="outline" type="button" onClick={() => setFacing(facing === 'environment' ? 'user' : 'environment')} disabled={Boolean(error)}><RefreshCw data-icon="inline-start" /> Cambiar cámara</Button>
          <Button type="button" onClick={capture} disabled={!ready || Boolean(error)}><Camera data-icon="inline-start" /> Capturar</Button>
        </div>
      </div>
    </div>
  )
}

// Selector de foto con dos opciones: tomarla con la cámara o elegirla de la galería / archivos
export function PhotoPicker({ photo, onChange, label = 'Agrega una fotografía (opcional)', hint = 'Tómala con la cámara o elígela de tu galería' }: {
  photo: string | null
  onChange: (dataUrl: string | null) => void
  label?: string
  hint?: string
}) {
  const cameraInput = useRef<HTMLInputElement>(null)
  const galleryInput = useRef<HTMLInputElement>(null)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [error, setError] = useState('')
  const [processing, setProcessing] = useState(false)

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Elige una imagen (JPG o PNG).')
      return
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setError(`La imagen pesa más de ${MAX_FILE_MB} MB. Prueba con otra.`)
      return
    }
    setError('')
    setProcessing(true)
    try {
      // Las fotos del celular suelen ser pesadas: se reducen para que pesen menos de 2 MB
      onChange(await compressImage(file))
    } catch {
      setError('No se pudo procesar la imagen. Prueba con otra.')
    } finally {
      setProcessing(false)
    }
  }

  function takePhoto() {
    setError('')
    // En celular se abre la cámara del teléfono; en computadora, la webcam dentro de la página
    if (isMobileDevice() || !navigator.mediaDevices?.getUserMedia) cameraInput.current?.click()
    else setCameraOpen(true)
  }

  return (
    <div className="photo-picker">
      {photo
        ? <div className="photo-preview"><img src={photo} alt="Foto del objeto" width={220} height={180} /><div><strong>Foto lista</strong><small>Se enviará con tu reporte.</small><span className="photo-preview-actions"><button type="button" className="text-link" onClick={takePhoto}>Tomar otra</button><button type="button" className="text-link" onClick={() => galleryInput.current?.click()}>Elegir otra</button><button type="button" className="text-link danger-link" onClick={() => onChange(null)}>Quitar</button></span></div></div>
        : <div className="photo-empty"><strong>{processing ? 'Procesando foto…' : label}</strong><small>{hint}</small>
            <div className="photo-buttons">
              <Button type="button" onClick={takePhoto} disabled={processing}><Camera data-icon="inline-start" /> Tomar foto</Button>
              <Button type="button" variant="outline" onClick={() => galleryInput.current?.click()} disabled={processing}><ImagePlus data-icon="inline-start" /> Subir desde galería</Button>
            </div>
          </div>}
      <input ref={cameraInput} className="sr-only" type="file" accept="image/*" capture="environment" onChange={handleFile} aria-label="Tomar foto con la cámara" />
      <input ref={galleryInput} className="sr-only" type="file" accept="image/*" onChange={handleFile} aria-label="Elegir foto de la galería" />
      {error && <p className="form-error" role="alert">{error}</p>}
      <CameraDialog open={cameraOpen} onClose={() => setCameraOpen(false)} onCapture={(dataUrl) => onChange(dataUrl)} />
    </div>
  )
}
