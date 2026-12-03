'use client'

import { Fragment, useMemo, useState } from 'react'
import { ArrowUpRight, ClipboardList, Clock3, Filter, Search, ShieldCheck } from 'lucide-react'
import type { StudentRecord } from '@/lib/app-types'

const statusClasses: Record<string, string> = {
  'En revisión': 'status-review',
  Publicado: 'status-published',
  Identificado: 'status-identified',
  Rechazada: 'status-rejected',
  Entregado: 'status-published',
  Aprobada: 'status-identified',
  Rechazado: 'status-rejected',
  'Dado de baja': 'status-rejected',
}

export function RecordsView({ records: allRecords }: { records: StudentRecord[] }) {
  const [tab, setTab] = useState<'all' | 'reports' | 'requests'>('all')
  const [query, setQuery] = useState('')
  const [openRow, setOpenRow] = useState<string | null>(null)
  const records = useMemo(() => {
    return allRecords.filter((record) => {
      const tabMatch = tab === 'all' || (tab === 'reports' ? record.kind === 'Reporte' : record.kind === 'Solicitud')
      const searchMatch = `${record.reference} ${record.title} ${record.status}`.toLowerCase().includes(query.toLowerCase())
      return tabMatch && searchMatch
    })
  }, [allRecords, query, tab])

  return (
    <div className="page-content">
      <div className="page-title-row"><div><p className="eyebrow">TU ACTIVIDAD</p><h1>Mis reportes y solicitudes</h1><p className="page-intro">Dale seguimiento a lo que compartiste con la comunidad.</p></div><div className="records-total"><ClipboardList size={17} /><span><strong>{records.length}</strong> casos</span></div></div>
      <section className="records-panel">
        <div className="records-toolbar">
          <div className="records-tabs" role="tablist" aria-label="Filtrar actividad">
            <button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'active' : ''} onClick={() => setTab('all')}>Todo <span>{allRecords.length}</span></button>
            <button role="tab" aria-selected={tab === 'reports'} className={tab === 'reports' ? 'active' : ''} onClick={() => setTab('reports')}>Mis reportes</button>
            <button role="tab" aria-selected={tab === 'requests'} className={tab === 'requests' ? 'active' : ''} onClick={() => setTab('requests')}>Mis solicitudes</button>
          </div>
          <label className="records-search"><Search size={16} /><span className="sr-only">Buscar en mis reportes</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar un caso" /></label>
        </div>
        <div className="records-table-wrap"><table className="records-table"><thead><tr><th>Referencia</th><th>Objeto</th><th>Tipo</th><th>Estado</th><th>Fecha</th><th><span className="sr-only">Detalle</span></th></tr></thead><tbody>
          {records.map((record) => <Fragment key={record.reference}><tr><td className="record-id">{record.reference}</td><td><strong>{record.title}</strong></td><td><span className="record-type"><Filter size={13} /> {record.kind}</span></td><td><span className={`status-chip ${statusClasses[record.status] || 'status-review'}`}><span /> {record.status}</span></td><td className="record-date">{record.date}</td><td><button className="record-action" aria-expanded={openRow === record.reference} aria-label={`Ver detalle de ${record.reference}`} onClick={() => setOpenRow(openRow === record.reference ? null : record.reference)}><ArrowUpRight size={16} /></button></td></tr>{openRow === record.reference && <tr className="record-detail-row"><td colSpan={6}>{record.comment ? <><strong>Comentario del administrador:</strong> {record.comment}</> : record.status === 'En revisión' ? 'El administrador todavía está revisando este caso.' : record.status === 'Aprobada' ? 'Tu solicitud fue aprobada. Entra a Mensajes para acordar la entrega.' : 'Sin comentarios adicionales.'}</td></tr>}</Fragment>)}
        </tbody></table>{records.length === 0 && <div className="table-empty"><p>{allRecords.length === 0 ? 'Todavía no tienes reportes ni solicitudes. Cuando reportes un objeto, aparecerá aquí.' : 'No hay casos que coincidan con la búsqueda.'}</p></div>}</div>
        <div className="records-footer"><span>Los cambios de estado pueden tardar un día hábil.</span><span><ShieldCheck size={14} /> Información visible solo para ti</span></div>
      </section>
      <aside className="tracking-note"><div><Clock3 size={18} /></div><span><strong>¿Tienes dudas sobre un estado?</strong><small>El equipo de Sistemas puede orientarte desde la sección de ayuda.</small></span></aside>
    </div>
  )
}
