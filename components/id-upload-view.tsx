'use client'

import { useState, type ChangeEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Camera, Clock3, FileText, IdCard, LogOut, ScrollText, ShieldCheck, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { acceptTerms, uploadIdDocument } from '@/app/actions'
import { TermsContent, TERMS_PDF_URL } from '@/components/terms-content'
import { authClient } from '@/lib/auth-client'
import { compressImage } from '@/lib/image'
import { CameraDialog } from '@/components/photo-picker'

export function IdUploadView({ userName, accountType, rejectedNote }: { userName: string; accountType: 'student' | 'staff'; rejectedNote: string | null }) {
  const isStaff = accountType === 'staff'
  const [fileName, setFileName] = useState('')
  const [cameraOpen, setCameraOpen] = useState(false)

  function takePhoto() {
    setError('')
    const mobile = window.matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
    if (mobile || !navigator.mediaDevices?.getUserMedia) document.getElementById('id-camera')?.click()
    else setCameraOpen(true)
  }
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
    const isPdf = file.type === 'application/pdf'
    if (!isPdf && !file.type.startsWith('image/')) {
      setError('Sube una imagen (JPG o PNG) o un PDF.')
      return
    }
    if (isPdf && file.size > 1.8 * 1024 * 1024) {
      setError('El PDF pesa más de 1.8 MB. Prueba con una foto o un PDF más ligero.')
      return
    }
    if (!isPdf && file.size > 12 * 1024 * 1024) {
      setError('La imagen es muy pesada. Prueba con una foto de menos de 12 MB.')
      return
    }
    setProcessing(true)
    setFileName(file.name)
    try {
      // Las fotos se reducen sin perder legibilidad; los PDF se guardan tal cual
      setPreview(isPdf ? await readAsDataUrl(file) : await compressImage(file, 1400, 0.82))
    } catch {
      setError('No se pudo leer el archivo. Prueba con otro.')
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
        <span className="brand-mark brand-mark--logo"><img src="/logos/itp.webp" width={157} height={120} alt="Logo ITP" /></span>
        <span className="access-form-brand-text"><small>TECNOLÓGICO NACIONAL DE MÉXICO</small><strong>Campus Pachuca</strong></span>
        <img className="access-tecnm" src="/logos/tecnm.webp" width={68} height={96} alt="Logo TecNM" />
      </header>

      <section className="id-gate-card">
        <span className="id-gate-icon"><IdCard /></span>
        <p className="access-eyebrow">ÚLTIMO PASO</p>
        <h1>{isStaff ? (firstName ? `${firstName}, valida tu puesto` : 'Valida tu puesto') : (firstName ? `${firstName}, sube tu credencial` : 'Sube tu credencial')}</h1>
        <p className="id-gate-intro">{isStaff
          ? 'Como personal del ITP, sube un documento que acredite tu puesto: credencial o gafete de empleado, o un oficio de asignación. La administración lo revisará y activará tu cuenta.'
          : 'Para mantener la plataforma segura, pedimos una foto de tu credencial institucional del ITP. Solo la ve el administrador y sirve para confirmar que eres parte de la comunidad si se presenta algún problema.'}</p>

        {rejectedNote && <div className="id-gate-alert"><TriangleAlert size={16} /><span><strong>Tu documento anterior fue rechazado.</strong> {rejectedNote}</span></div>}

        <label className={`id-drop ${preview ? 'has-preview' : ''}`} htmlFor="id-photo">
          {preview
            ? preview.startsWith('data:application/pdf') ? <span><FileText size={30} /><strong>{fileName}</strong><small>PDF listo para subir</small></span> : <img src={preview} alt="Vista previa de tu documento" width={900} height={600} />
            : <span><Camera size={26} /><strong>{processing ? 'Procesando archivo…' : isStaff ? 'Elige una foto o PDF de tu documento' : 'Toma o elige una foto de tu credencial'}</strong><small>{isStaff ? 'JPG, PNG o PDF · Que se lean tu nombre y tu puesto' : 'JPG, PNG o PDF · Que se lean tu nombre, foto y No. de control'}</small></span>}
          <input id="id-photo" type="file" accept="image/*,application/pdf" onChange={handleFile} />
        </label>
        <input id="id-camera" className="sr-only" type="file" accept="image/*" capture="environment" onChange={handleFile} aria-label="Tomar foto con la cámara" />
        <div className="photo-buttons"><Button type="button" variant="outline" onClick={takePhoto}><Camera data-icon="inline-start" /> Tomar foto</Button><Button type="button" variant="outline" onClick={() => document.getElementById('id-photo')?.click()}>{preview ? 'Elegir otro archivo' : 'Subir archivo o PDF'}</Button></div>
        <CameraDialog open={cameraOpen} onClose={() => setCameraOpen(false)} onCapture={(dataUrl) => { setPreview(dataUrl); setFileName('Foto tomada con la cámara') }} />

        {error && <p className="form-error" role="alert">{error}</p>}

        <Button className="access-submit id-submit" disabled={sending || processing || !preview} onClick={handleSubmit}>
          {sending ? 'Subiendo…' : isStaff ? 'Subir documento y continuar' : 'Subir credencial y continuar'} <ArrowRight data-icon="inline-end" />
        </Button>

        <p className="access-privacy-note"><ShieldCheck size={14} /> Tu documento solo lo ve la administración; no se muestra a otros usuarios ni se publica en el catálogo.</p>
        <button type="button" className="id-signout" onClick={() => void handleSignOut()}><LogOut size={14} /> Cerrar sesión</button>
      </section>
    </main>
  )
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'))
    reader.onload = () => resolve(String(reader.result))
    reader.readAsDataURL(file)
  })
}

function GateBrand() {
  return (
    <header className="id-gate-brand">
      <span className="brand-mark brand-mark--logo"><img src="/logos/itp.webp" width={157} height={120} alt="Logo ITP" /></span>
      <span className="access-form-brand-text"><small>TECNOLÓGICO NACIONAL DE MÉXICO</small><strong>Campus Pachuca</strong></span>
      <img className="access-tecnm" src="/logos/tecnm.webp" width={68} height={96} alt="Logo TecNM" />
    </header>
  )
}

function useSignOut() {
  const router = useRouter()
  return async () => {
    await authClient.signOut()
    router.replace('/sign-in')
    router.refresh()
  }
}

// Para cuentas que se crearon antes de que existieran los términos
export function TermsGateView({ userName }: { userName: string }) {
  const router = useRouter()
  const signOut = useSignOut()
  const [checked, setChecked] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const firstName = userName.trim().split(/\s+/)[0] || ''

  async function handleAccept() {
    setSending(true)
    setError('')
    try {
      const result = await acceptTerms()
      if (!result.ok) { setError(result.error); return }
      router.refresh()
    } catch {
      setError('No se pudo guardar tu aceptación. Inténtalo de nuevo.')
    } finally {
      setSending(false)
    }
  }

  return (
    <main className="id-gate">
      <GateBrand />
      <section className="id-gate-card terms-gate-card">
        <span className="id-gate-icon"><ScrollText /></span>
        <p className="access-eyebrow">ANTES DE CONTINUAR</p>
        <h1>{firstName ? `${firstName}, lee nuestros términos` : 'Lee nuestros términos'}</h1>
        <div className="terms-scroll terms-scroll--inline"><TermsContent /></div>
        <a className="text-link" href={TERMS_PDF_URL} target="_blank" rel="noreferrer" download>Descargar en PDF</a>
        <label className="check-line access-privacy"><input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} /><span>He leído y acepto los términos y condiciones del sistema de objetos perdidos del ITP.</span></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button className="access-submit id-submit" disabled={!checked || sending} onClick={handleAccept}>{sending ? 'Guardando…' : 'Aceptar y continuar'} <ArrowRight data-icon="inline-end" /></Button>
        <button type="button" className="id-signout" onClick={() => void signOut()}><LogOut size={14} /> Cerrar sesión</button>
      </section>
    </main>
  )
}

// Cuenta creada y documento subido, esperando la aprobación del administrador
export function PendingReviewView({ userName, accountType }: { userName: string; accountType: 'student' | 'staff' }) {
  const signOut = useSignOut()
  const router = useRouter()
  const firstName = userName.trim().split(/\s+/)[0] || ''
  return (
    <main className="id-gate">
      <GateBrand />
      <section className="id-gate-card">
        <span className="id-gate-icon id-gate-icon--wait"><Clock3 /></span>
        <p className="access-eyebrow">CUENTA EN REVISIÓN</p>
        <h1>{firstName ? `Gracias, ${firstName}` : 'Gracias'}</h1>
        <p className="id-gate-intro">{accountType === 'staff'
          ? 'Recibimos tu documento. La administración del Departamento de Sistemas y Computación validará tu puesto y activará tu cuenta. Vuelve a entrar más tarde.'
          : 'Recibimos tu credencial. Como tu No. de control supera los 11 semestres, la administración confirmará que sigues inscrito antes de activar tu cuenta. Vuelve a entrar más tarde.'}</p>
        <Button variant="outline" onClick={() => router.refresh()}>Revisar de nuevo</Button>
        <button type="button" className="id-signout" onClick={() => void signOut()}><LogOut size={14} /> Cerrar sesión</button>
      </section>
    </main>
  )
}
