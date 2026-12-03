'use client'

import { useState, type FormEvent } from 'react'
import { getMyIdDocument } from '@/app/actions'
import { DocumentPreview } from '@/components/document-preview'
import { TermsDialog } from '@/components/terms-dialog'
import { ArrowUpRight, CheckCircle2, ChevronDown, CircleHelp, IdCard, KeyRound, Mail, ScrollText, ShieldCheck, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { authClient } from '@/lib/auth-client'
import type { AppUser } from '@/lib/app-types'

const questions = [
  { title: '¿Cómo reporto un objeto?', answer: 'Abre “Reportar objeto”, elige si lo perdiste o lo encontraste y agrega una descripción con detalles que permitan reconocerlo. Al enviarlo recibirás un número de referencia.' },
  { title: '¿Cuánto tarda la validación?', answer: 'El equipo de administración revisa los reportes en un día hábil. Una vez validado, el objeto aparece en el catálogo sin mostrar datos personales.' },
  { title: '¿Cómo demuestro que un objeto es mío?', answer: 'Al solicitar su recuperación, comparte rasgos que no están publicados: una marca, un rayón, el contenido o algún detalle particular.' },
  { title: '¿Qué ocurre con mis datos personales?', answer: 'Tu matrícula y correo se usan para gestionar el reporte. No se muestran públicamente en el catálogo ni se comparten con otros estudiantes.' },
]

export function HelpView({ user, onNavigate, onSignOut }: { user: AppUser; onNavigate: (view: string) => void; onSignOut: () => void }) {
  const [open, setOpen] = useState(0)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [termsOpen, setTermsOpen] = useState(false)
  const [documentInfo, setDocumentInfo] = useState<{ image: string; status: string; note: string | null; uploadedAt: string } | null>(null)
  const [documentError, setDocumentError] = useState('')
  const [loadingDocument, setLoadingDocument] = useState(false)

  async function toggleDocument() {
    if (documentInfo) { setDocumentInfo(null); return }
    setLoadingDocument(true)
    setDocumentError('')
    try {
      const result = await getMyIdDocument()
      if (result.ok) setDocumentInfo(result)
      else setDocumentError(result.error)
    } catch {
      setDocumentError('No se pudo cargar tu documento.')
    } finally {
      setLoadingDocument(false)
    }
  }

  async function handlePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError('')
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const currentPassword = String(form.get('current-password') ?? '')
    const newPassword = String(form.get('new-password') ?? '')
    if (newPassword.length < 8) return setError('La nueva contraseña debe tener al menos 8 caracteres.')
    if (newPassword !== form.get('confirm-new-password')) return setError('Las contraseñas nuevas no coinciden.')
    setSaving(true)
    try {
      const result = await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true })
      if (result.error) {
        setError('La contraseña actual no es correcta.')
        return
      }
      formElement.reset()
      setMessage('Tu contraseña se actualizó correctamente.')
    } catch {
      setError('No se pudo cambiar la contraseña. Inténtalo de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  return <div className="page-content help-page"><div className="page-title-row"><div><p className="eyebrow">ESTAMOS PARA AYUDARTE</p><h1>Ayuda y cuenta</h1><p className="page-intro">Respuestas rápidas para que recuperar tus cosas sea más sencillo.</p></div><div className="help-icon"><CircleHelp /></div></div><div className="help-layout"><section className="faq-card"><div className="faq-heading"><span className="faq-icon"><CircleHelp /></span><span><p className="eyebrow">PREGUNTAS FRECUENTES</p><h2>¿En qué podemos ayudarte?</h2></span></div><div className="faq-list">{questions.map((question, index) => <div className={`faq-item ${open === index ? 'is-open' : ''}`} key={question.title}><button aria-expanded={open === index} onClick={() => setOpen(open === index ? -1 : index)}><strong>{question.title}</strong><ChevronDown size={17} /></button>{open === index && <p>{question.answer}</p>}</div>)}</div></section><aside className="contact-card"><span className="contact-icon"><Mail /></span><p className="eyebrow">¿NO ENCONTRASTE RESPUESTA?</p><h2>Hablemos con el equipo</h2><p>Acércate al Departamento de Sistemas y Computación para recibir apoyo con tu cuenta o un reporte.</p><div className="contact-detail"><ShieldCheck size={17} /><span><strong>Atención presencial</strong><small>Lunes a viernes · 9:00 a 14:00</small></span></div><button className="text-link" onClick={() => onNavigate('inicio')}>Volver al inicio <ArrowUpRight size={15} /></button></aside></div>
    <div className="help-layout account-layout">
      <section className="faq-card"><div className="faq-heading"><span className="faq-icon"><UserRound /></span><span><p className="eyebrow">MI CUENTA</p><h2>Datos de tu cuenta</h2></span></div>
        <div className="account-facts"><span><small>Nombre</small><strong>{user.name}</strong></span>{user.accountType !== 'staff' && <span><small>No. de control</small><strong>{user.username}</strong></span>}<span><small>{user.accountType === 'staff' ? 'Puesto' : 'Carrera'}</small><strong>{user.role === 'admin' ? 'Administración del sistema' : user.program || 'Sin registrar'}</strong></span><span><small>Correo</small><strong>{user.email}</strong></span><span><small>Tipo de cuenta</small><strong>{user.role === 'admin' ? 'Administrador' : user.accountType === 'staff' ? 'Personal / docente' : 'Estudiante'}</strong></span></div>
        {user.role !== 'admin' && <div className="account-document">
          <div className="account-document-head"><span><IdCard size={17} /><strong>Documento de verificación</strong></span><button className="text-link" onClick={() => void toggleDocument()} disabled={loadingDocument}>{loadingDocument ? 'Cargando…' : documentInfo ? 'Ocultar' : 'Ver mi documento'}</button></div>
          <p className="editor-hint">{user.accountType === 'staff' ? 'Es el documento que subiste para acreditar tu puesto.' : 'Es la credencial que subiste al crear tu cuenta.'} Solo tú y la administración pueden verlo.</p>
          {documentError && <p className="form-error">{documentError}</p>}
          {documentInfo && <div className="account-document-body">
            <DocumentPreview source={documentInfo.image} label="Tu documento de verificación" />
            <p className="editor-hint"><strong>Estado:</strong> {documentInfo.status === 'verified' ? 'Verificado por la administración' : documentInfo.status === 'rejected' ? 'Rechazado' : 'En revisión'} · Subido el {documentInfo.uploadedAt}{documentInfo.note ? ` · Nota: ${documentInfo.note}` : ''}</p>
          </div>}
        </div>}
        <button className="text-link account-terms" onClick={() => setTermsOpen(true)}><ScrollText size={15} /> Ver términos y condiciones</button>
        <TermsDialog open={termsOpen} onClose={() => setTermsOpen(false)} />
      </section>
      <section className="faq-card"><div className="faq-heading"><span className="faq-icon"><KeyRound /></span><span><p className="eyebrow">SEGURIDAD</p><h2>Cambiar contraseña</h2></span></div>
        <form className="form-stack" onSubmit={handlePassword}>
          <label className="form-label" htmlFor="current-password">Contraseña actual<span>*</span><input id="current-password" name="current-password" type="password" autoComplete="current-password" required /></label>
          <label className="form-label" htmlFor="new-password">Nueva contraseña<span>*</span><input id="new-password" name="new-password" type="password" minLength={8} autoComplete="new-password" required /></label>
          <label className="form-label" htmlFor="confirm-new-password">Confirmar nueva contraseña<span>*</span><input id="confirm-new-password" name="confirm-new-password" type="password" minLength={8} autoComplete="new-password" required /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          {message && <p className="inline-success"><CheckCircle2 size={15} /> {message}</p>}
          <div className="form-actions"><Button type="submit" className="primary-action" disabled={saving}>{saving ? 'Guardando…' : 'Actualizar contraseña'}</Button></div>
        </form>
      </section>
    </div>
    <button className="help-account-link" onClick={onSignOut}>¿Necesitas cerrar sesión? <span>Cerrar sesión</span></button></div>
}
