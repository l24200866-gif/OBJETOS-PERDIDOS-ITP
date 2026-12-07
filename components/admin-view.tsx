'use client'

import { Fragment, useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Archive, ArrowDownRight, ArrowRight, ArrowUpRight, Check, CheckCircle2, Clock3, FileSearch, IdCard, MoreHorizontal, PackageCheck, Pencil, Trash2, UserCheck, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { addCategory, approveAccount, archiveItem, deleteAccount, deleteCategory, getIdDocumentImage, reviewClaim, reviewIdDocument, reviewPublication, setUserRole, updateItem, updateReport } from '@/app/actions'
import { claimStatusLabels, type AdminClaim, type AdminData, type AdminReport, type ArchivedCase, type PublishedItem } from '@/lib/app-types'
import { campusLocations, MAX_SEMESTERS } from '@/lib/campus'
import { ObjectVisual } from '@/components/object-visual'
import { DocumentPreview } from '@/components/document-preview'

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
  const categoryNames = categories.map((category) => category.name)
  if (section === 'validar') return <ValidationSection reports={data.reports} categories={categoryNames} />
  if (section === 'publicados') return <PublishedSection items={data.published} categories={categoryNames} />
  if (section === 'solicitudes') return <ClaimsSection claims={data.claims} />

  const maxWeekly = Math.max(1, ...data.weekly.map((day) => day.total))

  return (
    <div className="page-content admin-page">
      <div className="page-title-row"><div><p className="eyebrow">ADMINISTRACIÓN DEL CAMPUS</p><h1>{section === 'archivados' ? 'Casos archivados' : section === 'usuarios' ? 'Usuarios y categorías' : 'Panel de control'}</h1><p className="page-intro">{section === 'panel' ? 'Un resumen claro para que nada se quede sin resolver.' : 'Gestiona los casos del sistema de Objetos Perdidos ITP.'}</p></div><span className="admin-date"><Clock3 size={15} /> Datos en tiempo real</span></div>
      {section === 'panel' && <>
        {data.metrics.pendingIds > 0 && <div className="admin-alert admin-alert--blue"><IdCard size={18} /><span><strong>{data.metrics.pendingIds} {data.metrics.pendingIds === 1 ? 'credencial nueva' : 'credenciales nuevas'} por revisar.</strong> Estos estudiantes ya usan la plataforma; verifica que la credencial sea real.</span><button className="text-link" onClick={() => onSectionChange('usuarios')}>Revisar <ArrowRight size={15} /></button></div>}
        {data.metrics.pendingAccounts > 0 && <div className="admin-alert"><UserCheck size={18} /><span><strong>{data.metrics.pendingAccounts} {data.metrics.pendingAccounts === 1 ? 'cuenta espera' : 'cuentas esperan'} tu aprobación.</strong> Personal o docentes por validar, o estudiantes con más de {MAX_SEMESTERS} semestres.</span><button className="text-link" onClick={() => onSectionChange('usuarios')}>Revisar <ArrowRight size={15} /></button></div>}
        <div className="admin-metrics">
          <MetricCard label="Publicaciones por revisar" value={data.metrics.pendingReports} trend={data.metrics.pendingReports ? 'Ya están en el catálogo' : 'Todo revisado'} icon={<FileSearch />} tone="gold" />
          <MetricCard label="Solicitudes abiertas" value={data.metrics.openClaims} trend="En revisión o por entregar" icon={<Clock3 />} tone="blue" />
          <MetricCard label="Objetos disponibles" value={data.metrics.availableItems} trend="En el catálogo" icon={<CheckCircle2 />} tone="green" />
          <MetricCard label="Entregados este mes" value={data.metrics.returnedThisMonth} trend="Objetos devueltos" icon={<ArrowDownRight />} tone="violet" />
        </div>
        <div className="admin-content-grid">
          <section className="admin-table-card"><div className="admin-card-heading"><div><p className="eyebrow">BANDEJA DE ENTRADA</p><h2>Publicaciones sin revisar</h2></div><button className="text-link" onClick={() => onSectionChange('validar')}>Ver todos <ArrowRight size={15} /></button></div>
            <div className="pending-list">
              {data.reports.length === 0 && <p className="queue-empty">No hay publicaciones por revisar. Cuando alguien reporte un objeto, aparecerá aquí.</p>}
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
      {section === 'archivados' && <ArchivedSection cases={data.archived} />}
      {section === 'usuarios' && <UsersSection users={data.users} categories={categories} />}
    </div>
  )
}

function MetricCard({ label, value, trend, icon, tone }: { label: string; value: number; trend: string; icon: React.ReactNode; tone: string }) {
  return <article className="metric-card"><span className={`metric-icon metric-icon--${tone}`}>{icon}</span><span className="metric-label">{label}</span><strong>{value}</strong><span className="metric-trend">{trend}</span></article>
}

function ValidationSection({ reports, categories }: { reports: AdminReport[]; categories: string[] }) {
  const [selectedId, setSelectedId] = useState<number | null>(reports[0]?.id ?? null)
  const [comment, setComment] = useState('')
  const [editing, setEditing] = useState(false)
  const { pending, feedback, setFeedback, run } = useAdminAction()
  const selected = reports.find((report) => report.id === selectedId) ?? reports[0]

  useEffect(() => {
    if (!reports.some((report) => report.id === selectedId)) setSelectedId(reports[0]?.id ?? null)
  }, [reports, selectedId])

  if (!selected) return <div className="page-content admin-page"><div className="page-title-row"><div><p className="eyebrow">REVISIÓN DE CONTENIDO</p><h1>Revisar publicaciones</h1><p className="page-intro">Los reportes ya aparecen en el catálogo. Revísalos y decide si se mantienen o se dan de baja.</p></div><span className="catalog-count">Todo revisado</span></div><div className="empty-state"><div className="empty-state-icon"><CheckCircle2 /></div><h2>La bandeja está al día</h2><p>Ya revisaste todas las publicaciones nuevas. Cuando alguien reporte un objeto, aparecerá aquí.</p><FeedbackLine feedback={feedback} /></div></div>

  const typeLabel = selected.type === 'found' ? 'Encontrado' : 'Perdido'
  const initials = selected.student.split(' ').map((word) => word[0]).slice(0, 2).join('')

  return (
    <div className="page-content admin-page">
      <div className="page-title-row"><div><p className="eyebrow">REVISIÓN DE CONTENIDO</p><h1>Revisar publicaciones</h1><p className="page-intro">Los reportes ya aparecen en el catálogo. Revísalos y decide si se mantienen o se dan de baja.</p></div><span className="catalog-count"><span className="count-dot" /> {reports.length} pendientes</span></div>
      <div className="validation-layout"><aside className="validation-queue"><div className="queue-header"><strong>Por revisar</strong><span>{reports.length}</span></div>{reports.map((report) => <button key={report.id} className={`queue-item ${selected.id === report.id ? 'is-active' : ''}`} onClick={() => { setSelectedId(report.id); setFeedback(null); setComment(''); setEditing(false) }}><span className="queue-item-dot" /><span><strong>{report.name}</strong><small>{report.folio} · {report.type === 'found' ? 'Encontrado' : 'Perdido'}</small><small>{report.student} · {report.createdAt}</small></span><ArrowUpRight size={15} /></button>)}</aside>
        <section className="review-card">
          <div className="review-heading"><span className="review-avatar">{initials}</span><span><p className="eyebrow">{typeLabel.toUpperCase()} · {selected.folio}</p><h2>{selected.name}</h2><small>Enviado por {selected.student} · {selected.username}</small></span><span className="status-chip status-published"><span />Publicado · sin revisar</span></div>
          {editing ? <ContentEditor
            key={selected.id}
            initial={{ name: selected.name, category: selected.category, location: selected.location, description: selected.description, date: selected.dateValue }}
            categories={categories}
            hasImage={Boolean(selected.image)}
            pending={pending}
            onCancel={() => setEditing(false)}
            onSave={(values) => run(() => updateReport(selected.id, values), () => setEditing(false))}
          /> : <>
          <div className="review-facts"><span><small>Ubicación</small><strong>{selected.location}</strong></span><span><small>Fecha del {selected.type === 'found' ? 'hallazgo' : 'extravío'}</small><strong>{selected.date}</strong></span><span><small>Categoría</small><strong>{selected.category}</strong></span><span><small>Cuenta</small><strong>{selected.student} · Estudiante</strong></span></div>
          <div className="review-description"><p className="eyebrow">DESCRIPCIÓN DEL OBJETO</p><p>{selected.description}</p>{selected.image && <img className="review-photo" src={selected.image} alt={`Foto de ${selected.name}`} width={900} height={675} loading="lazy" decoding="async" />}</div>
          <button className="text-link edit-toggle" onClick={() => { setEditing(true); setFeedback(null) }}><Pencil size={14} /> Editar contenido del reporte</button>
          </>}
          <label className="form-label" htmlFor="admin-comment">Comentario para el estudiante <small>Opcional si lo mantienes; obligatorio si lo das de baja.</small><textarea id="admin-comment" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Escribe una nota clara y respetuosa…" rows={3} /></label>
          <FeedbackLine feedback={feedback} />
          <div className="review-actions">
            <Button disabled={pending || editing} onClick={() => run(() => reviewPublication(selected.id, 'keep', comment), () => setComment(''))}><Check data-icon="inline-start" /> {pending ? 'Guardando…' : 'Mantener publicado'}</Button>
            <Button variant="destructive" disabled={pending || editing} onClick={() => run(() => reviewPublication(selected.id, 'remove', comment), () => setComment(''))}><X data-icon="inline-start" /> Dar de baja</Button>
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
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [viewing, setViewing] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const { pending, feedback, run } = useAdminAction()
  const pendingUsers = users.filter((user) => user.status === 'pending')
  const activeUsers = users.filter((user) => user.status !== 'pending' && `${user.name} ${user.username} ${user.program ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))

  const semesterLabel = (semester: number | null) => semester === null ? '—' : `${semester}°`

  return (
    <div className="users-stack">
      <FeedbackLine feedback={feedback} />
      <section className="records-panel admin-list-panel pending-accounts">
        <div className="admin-card-heading"><div><p className="eyebrow">CONTROL DE ACCESO</p><h2>Cuentas por aprobar</h2></div><span className="catalog-count">{pendingUsers.length} pendientes</span></div>
        <p className="editor-hint">Aquí llegan las cuentas del personal y los docentes (revisa el documento que acredita su puesto) y las de estudiantes cuyo No. de control supera los {MAX_SEMESTERS} semestres (confirma que siguen inscritos). Así evitamos cuentas fantasma.</p>
        {pendingUsers.length === 0 ? <p className="queue-empty">No hay cuentas esperando aprobación.</p> : <div className="records-table-wrap"><table className="records-table"><thead><tr><th>Tipo</th><th>Nombre</th><th>Carrera o puesto</th><th>Motivo</th><th>Documento</th><th>Acción</th></tr></thead><tbody>
          {pendingUsers.map((user) => <Fragment key={user.id}><tr><td>{user.accountType === 'staff' ? <span className="status-chip status-identified"><span />Personal</span> : <span className="record-id">{user.username}</span>}</td><td><strong>{user.name}</strong><small className="cell-sub">{user.email}</small></td><td>{user.program || '—'}</td><td>{user.accountType === 'staff' ? 'Validar puesto' : <span className="status-chip status-review"><span />{semesterLabel(user.semester)} semestre</span>}</td><td><CredentialBadge status={user.idStatus} open={viewing === user.id} onView={user.idStatus === 'missing' ? undefined : () => setViewing(viewing === user.id ? null : user.id)} /></td><td className="cell-actions"><Button size="sm" disabled={pending || user.idStatus === 'missing'} title={user.idStatus === 'missing' ? 'Espera a que suba su documento' : undefined} onClick={() => run(() => approveAccount(user.id))}><UserCheck data-icon="inline-start" /> Aprobar</Button><Button size="sm" variant="destructive" disabled={pending} onClick={() => run(() => deleteAccount(user.id))}><X data-icon="inline-start" /> Rechazar</Button></td></tr>
          {viewing === user.id && <tr className="record-detail-row"><td colSpan={6}><CredentialViewer user={user} pending={pending} onReview={(decision, note) => run(() => reviewIdDocument(user.id, decision, note), () => setViewing(null))} /></td></tr>}</Fragment>)}
        </tbody></table></div>}
      </section>

      <div className="admin-content-grid users-grid">
        <section className="records-panel admin-list-panel"><div className="admin-card-heading"><div><p className="eyebrow">ACCESO AL SISTEMA</p><h2>Usuarios registrados</h2></div><input className="admin-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar usuario" aria-label="Buscar usuario" /></div>
          <div className="records-table-wrap"><table className="records-table"><thead><tr><th>No. control</th><th>Nombre</th><th>Carrera o puesto</th><th>Semestre</th><th>Tipo</th><th>Documento</th><th>Acciones</th></tr></thead><tbody>
            {activeUsers.map((user) => <Fragment key={user.id}><tr>
              <td className="record-id">{user.username || '—'}</td>
              <td><strong>{user.name}</strong>{user.accountType === 'staff' && <small className="cell-sub">{user.email}</small>}</td>
              <td>{user.program || '—'}</td>
              <td>{user.role === 'admin' || user.accountType === 'staff' ? '—' : <span className={user.semester !== null && user.semester > MAX_SEMESTERS ? 'semester-warning' : ''}>{semesterLabel(user.semester)}</span>}</td>
              <td>{user.role === 'admin' ? 'Administrador' : user.accountType === 'staff' ? 'Personal' : 'Estudiante'}</td>
              <td>{user.role === 'admin' ? '—' : <CredentialBadge status={user.idStatus} onView={user.idStatus === 'missing' ? undefined : () => setViewing(viewing === user.id ? null : user.id)} open={viewing === user.id} />}</td>
              <td className="cell-actions">
                <button className="text-link" disabled={pending} onClick={() => run(() => setUserRole(user.id, user.role === 'admin' ? 'student' : 'admin'))}>{user.role === 'admin' ? 'Quitar admin' : 'Hacer admin'}</button>
                {user.role !== 'admin' && (confirmDelete === user.id
                  ? <><Button size="sm" variant="destructive" disabled={pending} onClick={() => run(() => deleteAccount(user.id), () => setConfirmDelete(null))}>Confirmar</Button><button className="text-link" onClick={() => setConfirmDelete(null)}>No</button></>
                  : <button className="text-link danger-link" disabled={pending} onClick={() => setConfirmDelete(user.id)}><Trash2 size={13} /> Eliminar</button>)}
              </td>
            </tr>
            {viewing === user.id && <tr className="record-detail-row"><td colSpan={7}><CredentialViewer user={user} pending={pending} onReview={(decision, note) => run(() => reviewIdDocument(user.id, decision, note), () => setViewing(null))} /></td></tr>}
            </Fragment>)}
          </tbody></table></div>
        </section>
        <section className="records-panel category-panel"><div className="admin-card-heading"><div><p className="eyebrow">ORGANIZA EL CATÁLOGO</p><h2>Categorías</h2></div></div>
          <form className="category-form" onSubmit={(event) => { event.preventDefault(); run(() => addCategory(newCategory), () => setNewCategory('')) }}><label htmlFor="new-category">Agregar categoría</label><div><input id="new-category" value={newCategory} onChange={(event) => setNewCategory(event.target.value)} placeholder="Ej. Paraguas" /><Button type="submit" size="sm" disabled={pending}>Agregar</Button></div></form>
          <div className="category-tags">{categories.map((category) => <span key={category.id}>{category.name}<button aria-label={`Eliminar categoría ${category.name}`} disabled={pending} onClick={() => run(() => deleteCategory(category.id))}><X size={13} /></button></span>)}</div>
        </section>
      </div>
    </div>
  )
}

type EditorValues = { name: string; category: string; location: string; description: string; date: string; removeImage: boolean }

// Formulario para que el administrador corrija o limpie el contenido de un reporte o publicación
function ContentEditor({ initial, categories, hasImage, pending, showDate = true, onCancel, onSave }: {
  initial: Omit<EditorValues, 'removeImage'>
  categories: string[]
  hasImage: boolean
  pending: boolean
  showDate?: boolean
  onCancel: () => void
  onSave: (values: EditorValues) => void
}) {
  const [values, setValues] = useState<EditorValues>({ ...initial, removeImage: false })
  const set = (field: keyof EditorValues, value: string | boolean) => setValues((current) => ({ ...current, [field]: value }))
  const categoryOptions = categories.includes(values.category) ? categories : [values.category, ...categories]
  const locationOptions = campusLocations.includes(values.location) ? campusLocations : [values.location, ...campusLocations]

  return (
    <div className="content-editor">
      <p className="eyebrow">EDITAR CONTENIDO</p>
      <p className="editor-hint">Corrige o elimina cualquier texto o foto inapropiada antes de publicarlo.</p>
      <label className="form-label" htmlFor="edit-name">Nombre del objeto<input id="edit-name" value={values.name} maxLength={80} onChange={(event) => set('name', event.target.value)} /></label>
      <div className="editor-row">
        <label className="form-label" htmlFor="edit-category">Categoría<select id="edit-category" value={values.category} onChange={(event) => set('category', event.target.value)}>{categoryOptions.map((option) => <option key={option}>{option}</option>)}</select></label>
        <label className="form-label" htmlFor="edit-location">Lugar<select id="edit-location" value={values.location} onChange={(event) => set('location', event.target.value)}>{locationOptions.map((option) => <option key={option}>{option}</option>)}</select></label>
        {showDate && <label className="form-label" htmlFor="edit-date">Fecha<input id="edit-date" type="date" value={values.date} onChange={(event) => set('date', event.target.value)} /></label>}
      </div>
      <label className="form-label" htmlFor="edit-description">Descripción<textarea id="edit-description" rows={4} value={values.description} onChange={(event) => set('description', event.target.value)} /></label>
      {hasImage && <label className="check-line editor-check"><input type="checkbox" checked={values.removeImage} onChange={(event) => set('removeImage', event.target.checked)} /> Quitar la foto (si es inapropiada o no corresponde al objeto)</label>}
      <div className="review-actions"><Button disabled={pending} onClick={() => onSave(values)}><Check data-icon="inline-start" /> {pending ? 'Guardando…' : 'Guardar cambios'}</Button><Button variant="outline" disabled={pending} onClick={onCancel}>Cancelar</Button></div>
    </div>
  )
}

function PublishedSection({ items, categories }: { items: PublishedItem[]; categories: string[] }) {
  const [openId, setOpenId] = useState<number | null>(null)
  const [mode, setMode] = useState<'edit' | 'retire'>('edit')
  const [reason, setReason] = useState('')
  const [query, setQuery] = useState('')
  const { pending, feedback, setFeedback, run } = useAdminAction()
  const visible = items.filter((item) => `${item.name} ${item.folio} ${item.location}`.toLowerCase().includes(query.trim().toLowerCase()))

  return (
    <div className="page-content admin-page">
      <div className="page-title-row"><div><p className="eyebrow">MODERACIÓN DEL CATÁLOGO</p><h1>Objetos publicados</h1><p className="page-intro">Revisa lo que ven los estudiantes. Puedes corregir una publicación o retirarla si tiene contenido indebido.</p></div><span className="catalog-count"><span className="count-dot" /> {items.length} publicados</span></div>
      <section className="records-panel admin-list-panel">
        <div className="admin-card-heading"><div><p className="eyebrow">CATÁLOGO ACTUAL</p><h2>Publicaciones</h2></div><input className="admin-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nombre, folio o lugar" aria-label="Buscar publicaciones" /></div>
        <FeedbackLine feedback={feedback} />
        <div className="published-list">
          {visible.length === 0 && <p className="queue-empty">No hay publicaciones que coincidan.</p>}
          {visible.map((item) => <article key={item.id} className="published-row">
            <div className="published-summary">
              <ObjectVisual item={{ kind: item.kind as never, color: 'blue', name: item.name, image: item.image }} compact />
              <span className="published-text"><strong>{item.name} {item.itemType === 'lost' ? <span className="lost-pill"><span /> Se busca</span> : <span className="available-pill"><span /> Encontrado</span>}{!item.reviewed && <span className="status-chip status-review"><span />Sin revisar</span>}</strong><small>{item.folio} · {item.category} · {item.location}</small><small>{item.reportedBy ? `Reportado por ${item.reportedBy}` : 'Registrado por la administración'} · {item.foundAt}{item.status === 'in_claim' ? ' · Con solicitud en proceso' : ''}</small></span>
              <span className="published-actions">
                <Button size="sm" variant="outline" onClick={() => { setOpenId(openId === item.id && mode === 'edit' ? null : item.id); setMode('edit'); setFeedback(null) }}><Pencil data-icon="inline-start" /> Editar</Button>
                <Button size="sm" variant="destructive" onClick={() => { setOpenId(openId === item.id && mode === 'retire' ? null : item.id); setMode('retire'); setReason(''); setFeedback(null) }}><Archive data-icon="inline-start" /> Retirar</Button>
              </span>
            </div>
            {openId === item.id && mode === 'edit' && <ContentEditor
              key={`edit-${item.id}`}
              initial={{ name: item.name, category: item.category, location: item.location, description: item.description, date: '' }}
              categories={categories}
              hasImage={Boolean(item.image && item.image.startsWith('data:'))}
              showDate={false}
              pending={pending}
              onCancel={() => setOpenId(null)}
              onSave={(values) => run(() => updateItem(item.id, values), () => setOpenId(null))}
            />}
            {openId === item.id && mode === 'retire' && <div className="content-editor">
              <p className="eyebrow">RETIRAR DEL CATÁLOGO</p>
              <label className="form-label" htmlFor={`retire-${item.id}`}>Motivo<textarea id={`retire-${item.id}`} rows={2} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Ej. Contenido inapropiado en la descripción" /></label>
              <div className="review-actions"><Button variant="destructive" disabled={pending} onClick={() => run(() => archiveItem(item.id, reason), () => setOpenId(null))}><Archive data-icon="inline-start" /> {pending ? 'Retirando…' : 'Confirmar retiro'}</Button><Button variant="outline" disabled={pending} onClick={() => setOpenId(null)}>Cancelar</Button></div>
            </div>}
          </article>)}
        </div>
      </section>
    </div>
  )
}

function ArchivedSection({ cases }: { cases: ArchivedCase[] }) {
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const visible = cases.filter((entry) => `${entry.title} ${entry.folio} ${entry.status}`.toLowerCase().includes(query.trim().toLowerCase()))

  return (
    <section className="records-panel admin-list-panel">
      <div className="admin-card-heading"><div><p className="eyebrow">HISTORIAL</p><h2>Casos archivados</h2></div><input className="admin-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por objeto o folio" aria-label="Buscar casos archivados" /></div>
      <div className="records-table-wrap"><table className="records-table"><thead><tr><th>Referencia</th><th>Objeto</th><th>Estado final</th><th>Fecha</th><th>Detalle</th></tr></thead><tbody>
        {visible.map((entry) => <ArchivedRows key={entry.key} entry={entry} open={openKey === entry.key} onToggle={() => setOpenKey(openKey === entry.key ? null : entry.key)} />)}
      </tbody></table>{visible.length === 0 && <div className="table-empty"><p>{cases.length === 0 ? 'Aún no hay casos archivados. Aquí aparecerán los objetos entregados y los casos rechazados.' : 'No hay casos que coincidan con la búsqueda.'}</p></div>}</div>
    </section>
  )
}

function ArchivedRows({ entry, open, onToggle }: { entry: ArchivedCase; open: boolean; onToggle: () => void }) {
  const fact = (label: string, value: string | null) => value ? <span><small>{label}</small><strong>{value}</strong></span> : null
  return <>
    <tr><td className="record-id">{entry.folio}</td><td><strong>{entry.title}</strong></td><td><span className={`status-chip ${entry.status === 'Entregado' ? 'status-published' : 'status-rejected'}`}><span />{entry.status}</span></td><td>{entry.date}</td><td><Button size="sm" variant="outline" onClick={onToggle}>{open ? 'Ocultar' : 'Ver información'}</Button></td></tr>
    {open && <tr className="record-detail-row"><td colSpan={5}>
      <div className="archived-detail">
        {entry.image ? <img className="archived-photo" src={entry.image} alt={entry.title} width={160} height={130} loading="lazy" decoding="async" /> : <div className="archived-photo archived-photo--empty"><Archive size={22} /></div>}
        <div>
          <div className="review-facts archived-facts">
            {fact('Categoría', entry.category)}
            {fact('Lugar', entry.location)}
            {fact('Fecha del hallazgo o reporte', entry.foundAt)}
            {fact('Tipo de reporte', entry.reportType)}
            {fact('Reportado por', entry.reportedBy)}
            {fact(entry.status === 'Entregado' ? 'Entregado a' : 'Solicitado por', entry.claimant)}
            {fact('Folio de la solicitud', entry.claimFolio !== entry.folio ? entry.claimFolio : null)}
            {fact('Fecha de cierre', entry.date)}
          </div>
          <p className="archived-text"><strong>Descripción:</strong> {entry.description}</p>
          {entry.claimDetails && <p className="archived-text"><strong>Lo que describió quien lo reclamó:</strong> {entry.claimDetails}</p>}
          {entry.adminComment && <p className="archived-text"><strong>Comentario del administrador:</strong> {entry.adminComment}</p>}
        </div>
      </div>
    </td></tr>}
  </>
}

const credentialLabels: Record<string, { label: string; className: string }> = {
  missing: { label: 'Sin subir', className: 'status-review' },
  uploaded: { label: 'Por revisar', className: 'status-identified' },
  verified: { label: 'Verificada', className: 'status-published' },
  rejected: { label: 'Rechazada', className: 'status-rejected' },
}

function CredentialBadge({ status, open, onView }: { status: string; open: boolean; onView?: () => void }) {
  const info = credentialLabels[status] ?? credentialLabels.missing
  return <span className="credential-cell"><span className={`status-chip ${info.className}`}><span />{info.label}</span>{onView && <button className="text-link" onClick={onView}>{open ? 'Ocultar' : 'Ver'}</button>}</span>
}

// Muestra la credencial que subió el estudiante para que el administrador la verifique
function CredentialViewer({ user, pending, onReview }: { user: AdminData['users'][number]; pending: boolean; onReview: (decision: 'verified' | 'rejected', note: string) => void }) {
  const [image, setImage] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  useEffect(() => {
    let active = true
    getIdDocumentImage(user.id).then((result) => {
      if (!active) return
      if (result.ok) setImage(result.image)
      else setError(result.error)
    }).catch(() => active && setError('No se pudo cargar la credencial.'))
    return () => { active = false }
  }, [user.id])

  return (
    <div className="credential-viewer">
      <div className="credential-image">{image ? <DocumentPreview source={image} label={`Documento de ${user.name}`} /> : <span>{error || 'Cargando documento…'}</span>}</div>
      <div className="credential-info">
        <p className="eyebrow">{user.accountType === 'staff' ? 'DOCUMENTO DEL PUESTO' : 'CREDENCIAL INSTITUCIONAL'}</p>
        <h3>{user.name}</h3>
        <p className="editor-hint">Compara con los datos de la cuenta: {user.accountType === 'staff' ? <>puesto <strong>{user.program || '—'}</strong></> : <>No. de control <strong>{user.username}</strong>, carrera <strong>{user.program || '—'}</strong></>}, correo <strong>{user.email}</strong>.{user.idUploadedAt ? ` Subido: ${user.idUploadedAt}.` : ''}</p>
        {user.idNote && <p className="editor-hint"><strong>Nota anterior:</strong> {user.idNote}</p>}
        <label className="form-label" htmlFor={`id-note-${user.id}`}>Comentario <small>Obligatorio si la rechazas.</small><textarea id={`id-note-${user.id}`} rows={2} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Ej. La foto está borrosa y no se lee el No. de control." /></label>
        <div className="review-actions">
          <Button size="sm" disabled={pending || !image} onClick={() => onReview('verified', note)}><Check data-icon="inline-start" /> Verificar</Button>
          <Button size="sm" variant="destructive" disabled={pending || !image} onClick={() => onReview('rejected', note)}><X data-icon="inline-start" /> Rechazar y pedir otra</Button>
        </div>
      </div>
    </div>
  )
}
