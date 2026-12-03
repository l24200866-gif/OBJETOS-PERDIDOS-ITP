'use client'

import { useState, type ChangeEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Camera, IdCard, LogOut, ShieldCheck, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { uploadIdDocument } from '@/app/actions'
import { authClient } from '@/lib/auth-client'
import { compressImage } from '@/lib/image'

export function IdUploadView({ userName, rejectedNote }: { userName: string; rejectedNote: string | null }) {
  const router = useRouter()
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [processing, setProcessing] = useState(false)
  const firstName = userName.trim().split(/\s+/)[0] || ''

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    setError('')
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'].includes(file.type) && !file.type.startsWith('image/')) {
      setError('Sube una imagen (JPG o PNG) de tu credencial.')
      return
    }
    if (file.size > 12 * 1024 * 1024) {
      setError('La imagen es muy pesada. Prueba con una foto de menos de 12 MB.')
      return
    }
    setProcessing(true)
    try {
      // Se reduce sin perder legibilidad para que se guarde rápido
      setPreview(await compressImage(file, 1400, 0.82))
    } catch {
      setError('No se pudo leer la imagen. Prueba con otra foto.')
    } finally {
      setProcessing(false)
    }
  }

  async function handleSubmit() {
    if (!preview) {
      setError('Primero elige la foto de tu credencial.')
      return
    }
    setSending(true)
    setError('')
    try {
      const result = await uploadIdDocument(preview)
      if (!result.ok) {
        setError(result.error)
        return
      }
      router.refresh()
    } catch {
      setError('No se pudo subir la credencial. Revisa tu conexión e inténtalo de nuevo.')
    } finally {
      setSending(false)
    }
  }

  async function handleSignOut() {
    await authClient.signOut()
    router.replace('/sign-in')
    router.refresh()
  }

  return (
    <main className="id-gate">
      <header className="id-gate-brand">
        <span className="brand-mark brand-mark--logo"><img src="/logos/itp.png" alt="Logo ITP" /></span>
        <span className="access-form-brand-text"><small>TECNOLÓGICO NACIONAL DE MÉXICO</small><strong>Campus Pachuca</strong></span>
        <img className="access-tecnm" src="/logos/tecnm.png" alt="Logo TecNM" />
      </header>

      <section className="id-gate-card">
        <span className="id-gate-icon"><IdCard /></span>
        <p className="access-eyebrow">ÚLTIMO PASO</p>
        <h1>{firstName ? `${firstName}, sube tu credencial` : 'Sube tu credencial'}</h1>
        <p className="id-gate-intro">Para mantener la plataforma segura, pedimos una foto de tu credencial institucional del ITP. Solo la ve el administrador y sirve para confirmar que eres parte de la comunidad si se presenta algún problema.</p>

        {rejectedNote && <div className="id-gate-alert"><TriangleAlert size={16} /><span><strong>Tu credencial anterior fue rechazada.</strong> {rejectedNote}</span></div>}

        <label className={`id-drop ${preview ? 'has-preview' : ''}`} htmlFor="id-photo">
          {preview
            ? <img src={preview} alt="Vista previa de tu credencial" />
            : <span><Camera size={26} /><strong>{processing ? 'Procesando foto…' : 'Toma o elige una foto de tu credencial'}</strong><small>JPG o PNG · Que se lean tu nombre, foto y No. de control</small></span>}
          <input id="id-photo" type="file" accept="image/*" onChange={handleFile} />
        </label>
        {preview && <button type="button" className="text-link id-change" onClick={() => document.getElementById('id-photo')?.click()}>Elegir otra foto</button>}

        {error && <p className="form-error" role="alert">{error}</p>}

        <Button className="access-submit id-submit" disabled={sending || processing || !preview} onClick={handleSubmit}>
          {sending ? 'Subiendo…' : 'Subir credencial y continuar'} <ArrowRight data-icon="inline-end" />
        </Button>

        <p className="access-privacy-note"><ShieldCheck size={14} /> Tu credencial no se muestra a otros estudiantes ni se publica en el catálogo.</p>
        <button type="button" className="id-signout" onClick={() => void handleSignOut()}><LogOut size={14} /> Cerrar sesión</button>
      </section>
    </main>
  )
}
