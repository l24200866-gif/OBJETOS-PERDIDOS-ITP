'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Archive, ArrowDownRight, ArrowRight, ArrowUpRight, Check, CheckCircle2, Clock3, FileSearch, MoreHorizontal, PackageCheck, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { addCategory, deleteCategory, reviewClaim, reviewReport, setUserRole } from '@/app/actions'
import { claimStatusLabels, type AdminClaim, type AdminData, type AdminReport } from '@/lib/app-types'

type AdminViewProps = {
  data: AdminData
  categories: { id: number; name: string }[]
  section: string
  onSectionChange: (section: string) => void
}

type Feedback = { type: 'success' | 'error'; text: string } | null

function FeedbackLine({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null
  return feedback.type === 'success'
    ? <p className="inline-success"><CheckCircle2 size={15} /> {feedback.text}</p>
    : <p className="form-error" role="alert">{feedback.text}</p>
}

// Ejecuta una acción del servidor, muestra el resultado y recarga los datos
function useAdminAction() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [feedback, setFeedback] = useState<Feedback>(null)

  function run(action: () => Promise<{ ok: true; message?: string } | { ok: false; error: string }>, onSuccess?: () => void) {
    setFeedback(null)
    startTransition(async () => {
      try {
        const result = await action()
        if (!result.ok) {
          setFeedback({ type: 'error', text: result.error })
          return
        }
        setFeedback({ type: 'success', text: result.message ?? 'Cambios guardados.' })
        onSuccess?.()
        router.refresh()
      } catch {
        setFeedback({ type: 'error', text: 'No se pudo completar la acción. Inténtalo de nuevo.' })
      }
    })
  }

  return { pending, feedback, setFeedback, run }
}

export function AdminView({ data, categories, section, onSectionChange }: AdminViewProps) {
  if (section === 'validar') return <ValidationSection reports={data.reports} />
  if (section === 'solicitudes') return <ClaimsSection claims={data.claims} />

  const maxWeekly = Math.max(1, ...data.weekly.map((day) => day.total))

  return (
    <div className="page-content admin-page">
      <div className="page-title-row"><div><p className="eyebrow">ADMINISTRACIÓN DEL CAMPUS</p><h1>{section === 'archivados' ? 'Casos archivados' : section === 'usuarios' ? 'Usuarios y categorías' : 'Panel de control'}</h1><p className="page-intro">{section === 'panel' ? 'Un resumen claro para que nada se quede sin resolver.' : 'Gestiona los casos del sistema de Objetos Perdidos ITP.'}</p></div><span className="admin-date"><Clock3 size={15} /> Datos en tiempo real</span></div>
      {section === 'panel' && <>
        <div className="admin-metrics">
          <MetricCard label="Reportes por validar" value={data.metrics.pendingReports} trend={data.metrics.pendingReports ? 'Requieren tu atención' : 'Todo revisado'} icon={<FileSearch />} tone="gold" />
          <MetricCard label="Solicitudes abiertas" value={data.metrics.openClaims} trend="En revisión o por entregar" icon={<Clock3 />} tone="blue" />
          <MetricCard label="Objetos disponibles" value={data.metrics.availableItems} trend="En el catálogo" icon={<CheckCircle2 />} tone="green" />
          <MetricCard label="Entregados este mes" value={data.metrics.returnedThisMonth} trend="Objetos devueltos" icon={<ArrowDownRight />} tone="violet" />
        </div>
        <div className="admin-content-grid">
          <section className="admin-table-card"><div className="admin-card-heading"><div><p className="eyebrow">BANDEJA DE ENTRADA</p><h2>Pendientes más antiguos</h2></div><button className="text-link" onClick={() => onSectionChange('validar')}>Ver todos <ArrowRight size={15} /></button></div>
            <div className="pending-list">
              {data.reports.length === 0 && <p className="queue-empty">No hay reportes pendientes. Cuando un estudiante envíe uno, aparecerá aquí.</p>}
              {data.reports.slice(0, 4).map((report) => <div className="pending-row" key={report.id}><span className="pending-initial">{report.name.slice(0, 1).toUpperCase()}</span><span className="pending-details"><strong>{report.name}</strong><small>{report.folio} · {report.student}</small></span><span className="pending-date">{report.createdAt.split(',')[0]}</span><button className="record-action" aria-label={`Revisar ${report.folio}`} onClick={() => onSectionChange('validar')}><ArrowUpRight size={16} /></button></div>)}
            </div>
            <div className="admin-card-foot">Una revisión rápida mantiene el catálogo confiable.</div>
          </section>
          <section className="admin-side-card"><div className="admin-card-heading"><div><p className="eyebrow">ESTADO DEL SISTEMA</p><h2>Actividad semanal</h2></div><MoreHorizontal size={18} /></div>
            <div className="activity-total"><strong>{data.weeklyTotal}</strong><span>reportes y solicitudes<br />en los últimos 7 días</span></div>
            <div className="mini-chart" aria-label="Actividad de los últimos 7 días">{data.weekly.map((day, index) => <span key={index} title={`${day.label}: ${day.total}`} style={{ height: `${Math.max(6, (day.total / maxWeekly) * 100)}%` }} />)}</div>
            <div className="chart-labels">{data.weekly.map((day, index) => <span key={index}>{day.label}</span>)}</div>
            <div className="chart-legend"><span /><small>Casos recibidos por día</small><strong>{data.weeklyTotal}</strong></div>
          </section>
        </div>
      </>}
      {section === 'archivados' && <section className="records-panel admin-list-panel"><div className="admin-card-heading"><div><p className="eyebrow">HISTORIAL</p><h2>Casos archivados</h2></div><span className="catalog-count">{data.archived.length} casos</span></div><div className="records-table-wrap"><table className="records-table"><thead><tr><th>Referencia</th><th>Objeto</th><th>Estado final</th><th>Fecha</th><th><span className="sr-only">Tipo</span></th></tr></thead><tbody>{data.archived.map((entry) => <tr key={`${entry.folio}-${entry.status}`}><td className="record-id">{entry.folio}</td><td><strong>{entry.title}</strong></td><td><span className={`status-chip ${entry.status === 'Entregado' ? 'status-published' : 'status-rejected'}`}><span />{entry.status}</span></td><td>{entry.date}</td><td><Archive size={16} /></td></tr>)}</tbody></table>{data.archived.length === 0 && <div className="table-empty"><p>Aún no hay casos archivados. Aquí aparecerán los objetos entregados y los casos rechazados.</p></div>}</div></section>}
      {section === 'usuarios' && <UsersSection users={data.users} categories={categories} />}
    </div>
  )
}

function MetricCard({ label, value, trend, icon, tone }: { label: string; value: number; trend: string; icon: React.ReactNode; tone: string }) {
  return <article className="metric-card"><span className={`metric-icon metric-icon--${tone}`}>{icon}</span><span className="metric-label">{label}</span><strong>{value}</strong><span className="metric-trend">{trend}</span></article>
}

function ValidationSection({ reports }: { reports: AdminReport[] }) {
  const [selectedId, setSelectedId] = useState<number | null>(reports[0]?.id ?? null)
  const [comment, setComment] = useState('')
  const { pending, feedback, setFeedback, run } = useAdminAction()
  const selected = reports.find((report) => report.id === selectedId) ?? reports[0]

  useEffect(() => {
    if (!reports.some((report) => report.id === selectedId)) setSelectedId(reports[0]?.id ?? null)
  }, [reports, selectedId])

  if (!selected) return <div className="page-content admin-page"><div className="page-title-row"><div><p className="eyebrow">REVISIÓN DE CONTENIDO</p><h1>Validar reportes</h1><p className="page-intro">Verifica la información antes de publicar en el catálogo.</p></div><span className="catalog-count">Todo revisado</span></div><div className="empty-state"><div className="empty-state-icon"><CheckCircle2 /></div><h2>La bandeja está al día</h2><p>Ya revisaste todos los reportes pendientes. Cuando llegue uno nuevo, aparecerá aquí.</p><FeedbackLine feedback={feedback} /></div></div>

  const typeLabel = selected.type === 'found' ? 'Encontrado' : 'Perdido'
  const initials = selected.student.split(' ').map((word) => word[0]).slice(0, 2).join('')

  return (
    <div className="page-content admin-page">
      <div className="page-title-row"><div><p className="eyebrow">REVISIÓN DE CONTENIDO</p><h1>Validar reportes</h1><p className="page-intro">Verifica la información antes de publicar en el catálogo.</p></div><span className="catalog-count"><span className="count-dot" /> {reports.length} pendientes</span></div>
      <div className="validation-layout"><aside className="validation-queue"><div className="queue-header"><strong>Por revisar</strong><span>{reports.length}</span></div>{reports.map((report) => <button key={report.id} className={`queue-item ${selected.id === report.id ? 'is-active' : ''}`} onClick={() => { setSelectedId(report.id); setFeedback(null); setComment('') }}><span className="queue-item-dot" /><span><strong>{report.name}</strong><small>{report.folio} · {report.type === 'found' ? 'Encontrado' : 'Perdido'}</small><small>{report.student} · {report.createdAt}</small></span><ArrowUpRight size={15} /></button>)}</aside>
        <section className="review-card">
          <div className="review-heading"><span className="review-avatar">{initials}</span><span><p className="eyebrow">{typeLabel.toUpperCase()} · {selected.folio}</p><h2>{selected.name}</h2><small>Enviado por {selected.student} · {selected.username}</small></span><span className="status-chip status-review"><span />En revisión</span></div>
          <div className="review-facts"><span><small>Ubicación</small><strong>{selected.location}</strong></span><span><small>Fecha del {selected.type === 'found' ? 'hallazgo' : 'extravío'}</small><strong>{selected.date}</strong></span><span><small>Categoría</small><strong>{selected.category}</strong></span><span><small>Cuenta</small><strong>{selected.student} · Estudiante</strong></span></div>
          <div className="review-description"><p className="eyebrow">DESCRIPCIÓN DEL OBJETO</p><p>{selected.description}</p>{selected.image && <img className="review-photo" src={selected.image} alt={`Foto de ${selected.name}`} />}</div>
          <label className="form-label" htmlFor="admin-comment">Comentario para el estudiante <small>Opcional al aprobar; obligatorio si rechazas.</small><textarea id="admin-comment" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Escribe una nota clara y respetuosa…" rows={3} /></label>
          <FeedbackLine feedback={feedback} />
          <div className="review-actions">
            <Button disabled={pending} onClick={() => run(() => reviewReport(selected.id, 'approve', comment), () => setComment(''))}><Check data-icon="inline-start" /> {pending ? 'Guardando…' : selected.type === 'found' ? 'Aprobar y publicar' : 'Aprobar reporte'}</Button>
            <Button variant="destructive" disabled={pending} onClick={() => run(() => reviewReport(selected.id, 'reject', comment), () => setComment(''))}><X data-icon="inline-start" /> Rechazar</Button>
          </div>
        </section>
      </div>
    </div>
  )
}

function ClaimsSection({ claims }: { claims: AdminClaim[] }) {
  const [openId, setOpenId] = useState<number | null>(null)
  const [comment, setComment] = useState('')
  const { pending, feedback, run } = useAdminAction()

  return (
    <div className="page-content admin-page">
      <div className="page-title-row"><div><p className="eyebrow">ADMINISTRACIÓN DEL CAMPUS</p><h1>Solicitudes</h1><p className="page-intro">Compara la descripción del estudiante con el objeto antes de entregarlo.</p></div><span className="admin-date"><Clock3 size={15} /> Datos en tiempo real</span></div>
      <section className="records-panel admin-list-panel"><div className="admin-card-heading"><div><p className="eyebrow">RECUPERACIÓN DE OBJETOS</p><h2>Solicitudes de recuperación</h2></div><span className="catalog-count">{claims.length} {claims.length === 1 ? 'solicitud' : 'solicitudes'}</span></div>
        <FeedbackLine feedback={feedback} />
        <div className="records-table-wrap"><table className="records-table"><thead><tr><th>Referencia</th><th>Objeto</th><th>Estudiante</th><th>Estado</th><th>Fecha</th><th>Acción</th></tr></thead><tbody>
          {claims.map((claim) => <ClaimRows key={claim.id} claim={claim} open={openId === claim.id} pending={pending} comment={comment} onComment={setComment} onToggle={() => { setOpenId(openId === claim.id ? null : claim.id); setComment('') }} onDecision={(decision) => run(() => reviewClaim(claim.id, decision, comment), () => { setOpenId(null); setComment('') })} />)}
        </tbody></table>{claims.length === 0 && <div className="table-empty"><p>No hay solicitudes abiertas. Cuando un estudiante reclame un objeto, aparecerá aquí.</p></div>}</div>
      </section>
    </div>
  )
}

function ClaimRows({ claim, open, pending, comment, onComment, onToggle, onDecision }: { claim: AdminClaim; open: boolean; pending: boolean; comment: string; onComment: (value: string) => void; onToggle: () => void; onDecision: (decision: 'approve' | 'reject' | 'deliver') => void }) {
  const status = claimStatusLabels[claim.status] ?? claim.status
  return <>
    <tr><td className="record-id">{claim.folio}</td><td><strong>{claim.item}</strong></td><td>{claim.student}</td><td><span className={`status-chip ${claim.status === 'approved' ? 'status-identified' : 'status-review'}`}><span />{status}</span></td><td className="record-date">{claim.date}</td><td><Button size="sm" variant="outline" onClick={onToggle}>{open ? 'Cerrar' : 'Revisar'}</Button></td></tr>
    {open && <tr className="record-detail-row"><td colSpan={6}>
      <p><strong>Lo que describe el estudiante ({claim.username}):</strong> {claim.details}</p>
      <label className="form-label" htmlFor={`claim-comment-${claim.id}`}>Comentario para el estudiante <small>Obligatorio si rechazas.</small><textarea id={`claim-comment-${claim.id}`} value={comment} onChange={(event) => onComment(event.target.value)} rows={2} placeholder="Ej. Pasa el lunes a las 10:00 con tu credencial." /></label>
      <div className="review-actions">
        {claim.status === 'review' && <Button size="sm" disabled={pending} onClick={() => onDecision('approve')}><Check data-icon="inline-start" /> Aprobar</Button>}
        <Button size="sm" variant="outline" disabled={pending} onClick={() => onDecision('deliver')}><PackageCheck data-icon="inline-start" /> Marcar como entregado</Button>
        <Button size="sm" variant="destructive" disabled={pending} onClick={() => onDecision('reject')}><X data-icon="inline-start" /> Rechazar</Button>
      </div>
    </td></tr>}
  </>
}

function UsersSection({ users, categories }: { users: AdminData['users']; categories: { id: number; name: string }[] }) {
  const [newCategory, setNewCategory] = useState('')
  const { pending, feedback, run } = useAdminAction()

  return (
    <div className="admin-content-grid users-grid">
      <section className="records-panel admin-list-panel"><div className="admin-card-heading"><div><p className="eyebrow">ACCESO AL SISTEMA</p><h2>Usuarios registrados</h2></div><span className="catalog-count">{users.length} usuarios</span></div>
        <FeedbackLine feedback={feedback} />
        <div className="records-table-wrap"><table className="records-table"><thead><tr><th>No. control</th><th>Nombre</th><th>Carrera</th><th>Rol</th><th><span className="sr-only">Acción</span></th></tr></thead><tbody>
          {users.map((user) => <tr key={user.id}><td className="record-id">{user.username}</td><td><strong>{user.name}</strong></td><td>{user.program || '—'}</td><td>{user.role === 'admin' ? 'Administrador' : 'Estudiante'}</td><td><button className="text-link" disabled={pending} onClick={() => run(() => setUserRole(user.id, user.role === 'admin' ? 'student' : 'admin'))}>{user.role === 'admin' ? 'Quitar admin' : 'Hacer admin'}</button></td></tr>)}
        </tbody></table></div>
      </section>
      <section className="records-panel category-panel"><div className="admin-card-heading"><div><p className="eyebrow">ORGANIZA EL CATÁLOGO</p><h2>Categorías</h2></div></div>
        <form className="category-form" onSubmit={(event) => { event.preventDefault(); run(() => addCategory(newCategory), () => setNewCategory('')) }}><label htmlFor="new-category">Agregar categoría</label><div><input id="new-category" value={newCategory} onChange={(event) => setNewCategory(event.target.value)} placeholder="Ej. Paraguas" /><Button type="submit" size="sm" disabled={pending}>Agregar</Button></div></form>
        <div className="category-tags">{categories.map((category) => <span key={category.id}>{category.name}<button aria-label={`Eliminar categoría ${category.name}`} disabled={pending} onClick={() => run(() => deleteCategory(category.id))}><X size={13} /></button></span>)}</div>
      </section>
    </div>
  )
}
