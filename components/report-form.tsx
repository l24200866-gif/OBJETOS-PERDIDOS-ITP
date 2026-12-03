'use client'

import { useState } from 'react'
import { ArrowLeft, ArrowRight, Camera, CheckCircle2, FileCheck2, MapPin, ShieldCheck, UploadCloud } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { createReport } from '@/app/actions'

// Reduce la foto antes de enviarla para que se guarde rápido en la base de datos
function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'))
    reader.onload = () => {
      const image = new Image()
      image.onerror = () => reject(new Error('No se pudo leer la imagen.'))
      image.onload = () => {
        const scale = Math.min(1, 900 / Math.max(image.width, image.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(image.width * scale)
        canvas.height = Math.round(image.height * scale)
        const context = canvas.getContext('2d')
        if (!context) return reject(new Error('No se pudo procesar la imagen.'))
        context.fillStyle = '#ffffff'
        context.fillRect(0, 0, canvas.width, canvas.height)
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.78))
      }
      image.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

export function ReportForm({ categories, onCancel, onComplete }: { categories: string[]; onCancel: () => void; onComplete: (reference: string) => void }) {
  const [type, setType] = useState<'lost' | 'found'>('lost')
  const [photoName, setPhotoName] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [error, setError] = useState('')
  const [photoData, setPhotoData] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)

  function handlePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setPhotoError('Elige una imagen JPG o PNG de máximo 2 MB.')
      setPhotoName('')
      return
    }
    setPhotoName(file.name)
    setPhotoError('')
    compressImage(file).then(setPhotoData).catch(() => { setPhotoError('No se pudo procesar la imagen. Prueba con otra.'); setPhotoName(''); setPhotoData(null) })
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('object-name') || '').trim()
    const description = String(form.get('description') || '').trim()
    if (!name || description.length < 10 || !form.get('category') || !form.get('date') || !form.get('location')) {
      setError('Completa los campos obligatorios y agrega una descripción más detallada.')
      return
    }
    if (String(form.get('date')) > today) {
      setError('La fecha no puede ser posterior a hoy.')
      return
    }
    setSending(true)
    setError('')
    try {
      const result = await createReport({
        type,
        name,
        category: String(form.get('category')),
        date: String(form.get('date')),
        description,
        location: String(form.get('location')),
        image: photoData,
      })
      if (!result.ok) { setError(result.error); return }
      onComplete(result.folio ?? '')
    } catch {
      setError('No se pudo enviar el reporte. Revisa tu conexión e inténtalo de nuevo.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="page-content form-page">
      <button className="back-link" onClick={onCancel}><ArrowLeft size={16} /> Volver al inicio</button>
      <div className="form-layout">
        <section className="form-main-card">
          <p className="eyebrow">COMPARTE LOS DETALLES</p><h1>{type === 'lost' ? 'Reportar un objeto' : 'Reportar un hallazgo'}</h1>
          <p className="page-intro">Entre más detalles compartas, más fácil será encontrar a su dueño.</p>
          <div className="segmented-choice" role="group" aria-label="Tipo de reporte">
            <button type="button" className={type === 'lost' ? 'is-selected' : ''} onClick={() => setType('lost')}><span className="choice-dot" /> Lo perdí</button>
            <button type="button" className={type === 'found' ? 'is-selected' : ''} onClick={() => setType('found')}><span className="choice-dot" /> Lo encontré</button>
          </div>
          <form onKeyDownCapture={(event) => { if (event.key === 'Enter' && (event.nativeEvent.isComposing || event.keyCode === 229)) event.preventDefault() }} onSubmit={handleSubmit} className="form-stack" noValidate>
            <div className="form-grid">
              <label className="form-label form-grid-full" htmlFor="object-name">Nombre del objeto <span>*</span><input id="object-name" name="object-name" placeholder="Ej. Calculadora científica" required /></label>
              <label className="form-label" htmlFor="category">Categoría <span>*</span><select id="category" name="category" defaultValue=""><option value="" disabled>Selecciona una categoría</option>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
              <label className="form-label" htmlFor="date">Fecha aproximada <span>*</span><input id="date" type="date" name="date" max={today} required /></label>
              <label className="form-label form-grid-full" htmlFor="description">Descripción detallada <span>*</span><textarea id="description" name="description" rows={4} placeholder="Marca, color, señas particulares… Evita descripciones generales." required /></label>
              <label className="form-label form-grid-full" htmlFor="location">Lugar {type === 'lost' ? 'donde lo perdiste' : 'donde lo encontraste'} <span>*</span><select id="location" name="location" defaultValue=""><option value="" disabled>Selecciona un espacio del campus</option><option>Edificio Y · Aulas</option><option>Edificio Y · Planta baja</option><option>Mesitas afuera del Edificio Y</option><option>Laboratorio de Métodos</option><option>Centro de Cómputo</option><option>Área de Mantenimiento</option><option>Gimnasio Miguel Hidalgo</option><option>Otro espacio cercano</option></select></label>
            </div>
            <label className="upload-area" htmlFor="photo-upload"><input id="photo-upload" type="file" accept="image/png,image/jpeg" onChange={handlePhoto} /><span className="upload-icon"><UploadCloud /></span><span><strong>{photoName || 'Agrega una fotografía (opcional)'}</strong><small>JPG o PNG · máximo 2 MB</small></span><span className="upload-trigger">Elegir archivo</span></label>
            {photoError && <p className="form-error" role="alert">{photoError}</p>}
            <div className="form-security-note"><ShieldCheck size={16} /><span>Tu reporte será revisado por el administrador antes de publicarse.</span></div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="form-actions"><Button type="submit" className="primary-action" disabled={sending}>{sending ? 'Enviando…' : 'Enviar reporte'} <ArrowRight data-icon="inline-end" /></Button><Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button></div>
          </form>
        </section>
        <aside className="form-aside form-aside--green"><div className="aside-icon"><FileCheck2 /></div><h3>Un buen reporte hace la diferencia</h3><p>Los reportes claros ayudan a que la comunidad identifique sus pertenencias más rápido.</p><div className="aside-tip"><CheckCircle2 size={17} /><span><strong>Incluye detalles únicos</strong><small>Marcas, colores y señas que no sean evidentes.</small></span></div><div className="aside-tip"><MapPin size={17} /><span><strong>Ubica el lugar</strong><small>Edificio, salón o espacio común del campus.</small></span></div><div className="aside-tip"><Camera size={17} /><span><strong>Una foto ayuda</strong><small>Evita mostrar nombres o información personal.</small></span></div></aside>
      </div>
    </div>
  )
}

export function ConfirmationView({ kind, reference, onNavigate }: { kind: 'report' | 'request'; reference: string; onNavigate: (view: string) => void }) {
  return (
    <div className="page-content confirmation-page">
      <div className="confirmation-card"><div className="confirmation-icon"><CheckCircle2 /></div><p className="eyebrow">TODO EN ORDEN</p><h1>{kind === 'report' ? '¡Reporte recibido!' : '¡Solicitud enviada!'}</h1><p className="confirmation-copy">{kind === 'report' ? 'Gracias por ayudarnos a conectar con la comunidad. Revisaremos tu reporte antes de compartirlo.' : 'El equipo del ITP revisará los rasgos que compartiste y te avisará cuando haya novedades.'}</p><div className="reference-box"><span>Tu número de referencia</span><strong>{reference}</strong><span className="review-status"><span /> En revisión</span></div><div className="confirmation-actions"><Button className="primary-action" onClick={() => onNavigate('mis-reportes')}>Ver mis reportes <ArrowRight data-icon="inline-end" /></Button><Button variant="outline" onClick={() => onNavigate('inicio')}>Volver al inicio</Button></div><p className="confirmation-footnote"><ShieldCheck size={15} /> Conserva tu folio para consultar el estado.</p></div>
    </div>
  )
}
