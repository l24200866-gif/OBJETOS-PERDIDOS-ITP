'use client'

import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, CheckCircle2, ChevronRight, MapPin, Search, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ObjectVisual } from '@/components/object-visual'
import type { FoundItem } from '@/lib/lost-found-data'
import type { CatalogItem } from '@/lib/app-types'
import { createClaim } from '@/app/actions'

type CatalogViewProps = { items: CatalogItem[]; categories: string[]; initialSearch?: string; onSelectItem: (id: string) => void }

export function CatalogView({ items, categories: categoryNames, initialSearch = '', onSelectItem }: CatalogViewProps) {
  const [search, setSearch] = useState(initialSearch)
  const [category, setCategory] = useState('Todas las categorías')
  const categories = ['Todas las categorías', ...Array.from(new Set([...categoryNames, ...items.map((item) => item.category)]))]
  const visibleItems = useMemo(() => items.filter((item) => {
    const matchesSearch = `${item.name} ${item.location} ${item.description}`.toLowerCase().includes(search.toLowerCase())
    return matchesSearch && (category === 'Todas las categorías' || item.category === category)
  }), [items, category, search])

  return (
    <div className="page-content">
      <div className="page-title-row">
        <div><p className="eyebrow">CATÁLOGO DEL CAMPUS</p><h1>Objetos encontrados</h1><p className="page-intro">Quizá algo que buscas ya está esperando por ti.</p></div>
        <span className="catalog-count"><span className="count-dot" /> {items.length} {items.length === 1 ? 'objeto disponible' : 'objetos disponibles'}</span>
      </div>
      <section className="catalog-toolbar" aria-label="Filtros del catálogo">
        <label className="search-field">
          <Search size={17} aria-hidden="true" />
          <span className="sr-only">Buscar por nombre, lugar o descripción</span>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Busca por nombre, lugar o palabra clave" />
          <kbd>⌘ K</kbd>
        </label>
        <label className="select-field"><span className="sr-only">Filtrar por categoría</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            {categories.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
      </section>
      <div className="results-line"><span>{visibleItems.length} {visibleItems.length === 1 ? 'resultado' : 'resultados'}</span><span className="verified-note"><ShieldCheck size={15} /> Todos los reportes son revisados</span></div>
      {visibleItems.length > 0 ? (
        <div className="catalog-grid">
          {visibleItems.map((item) => <CatalogCard key={item.id} item={item} onClick={() => onSelectItem(item.id)} />)}
        </div>
      ) : (
        <div className="empty-state"><div className="empty-state-icon"><Search /></div><h2>No encontramos coincidencias</h2><p>Prueba con otro nombre o quita algún filtro para ampliar la búsqueda.</p><Button variant="outline" onClick={() => { setSearch(''); setCategory('Todas las categorías') }}>Limpiar filtros</Button></div>
      )}
      <p className="privacy-footnote"><ShieldCheck size={15} /> Para proteger la identidad, no mostramos datos personales en el catálogo.</p>
    </div>
  )
}

function CatalogCard({ item, onClick }: { item: FoundItem; onClick: () => void }) {
  return (
    <button className="catalog-card" onClick={onClick}>
      <ObjectVisual item={item} />
      <span className="catalog-card-content">
        <span className="catalog-card-top"><span className="category-label">{item.category}</span><span className="available-pill"><span /> Disponible</span></span>
        <strong>{item.name}</strong>
        <span className="catalog-card-location"><MapPin size={14} /> {item.location}</span>
        <span className="catalog-card-bottom"><span>Encontrado {item.date}</span><ArrowUpRight size={16} /></span>
      </span>
    </button>
  )
}

export function ObjectDetailView({ item, onBack, onRequest }: { item: FoundItem; onBack: () => void; onRequest: () => void }) {
  return (
    <div className="page-content detail-page">
      <button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Volver al catálogo</button>
      <div className="detail-layout">
        <div className="detail-art"><ObjectVisual item={item} /><span className="art-note"><CheckCircle2 size={15} /> Reporte validado por el equipo ITP</span></div>
        <section className="detail-info">
          <div className="detail-status"><span className="available-pill"><span /> Disponible</span><span className="category-label">{item.category}</span></div>
          <p className="eyebrow">{item.reference} · ENCONTRADO {item.date.toUpperCase()}</p>
          <h1>{item.name}</h1>
          <p className="detail-description">{item.description}</p>
          <div className="detail-location"><span className="location-icon"><MapPin size={18} /></span><span><small>Última ubicación</small><strong>{item.location}</strong></span></div>
          <div className="detail-safe-note"><ShieldCheck size={18} /><span>¿Crees que es tuyo? Para reclamarlo, cuéntanos detalles que no se muestran en esta publicación.</span></div>
          <Button className="primary-action detail-cta" onClick={onRequest}>Solicitar recuperación <ArrowRight data-icon="inline-end" /></Button>
          <button className="text-link report-link" onClick={onBack}>Volver a los objetos <ChevronRight size={15} /></button>
        </section>
      </div>
    </div>
  )
}

export function RecoveryRequestView({ item, onCancel, onComplete }: { item: CatalogItem; onCancel: () => void; onComplete: (reference: string) => void }) {
  const [traits, setTraits] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (traits.trim().length < 12 || !confirmed) {
      setError('Describe al menos un rasgo que no aparece en la publicación y confirma que el objeto es tuyo.')
      return
    }
    setSending(true)
    setError('')
    try {
      const result = await createClaim(item.itemId, traits)
      if (!result.ok) { setError(result.error); return }
      onComplete(result.folio ?? '')
    } catch {
      setError('No se pudo enviar la solicitud. Revisa tu conexión e inténtalo de nuevo.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="page-content form-page">
      <button className="back-link" onClick={onCancel}><ArrowLeft size={16} /> Volver al objeto</button>
      <div className="form-layout">
        <section className="form-main-card">
          <p className="eyebrow">RECUPERA TUS PERTENENCIAS</p><h1>Solicitar recuperación</h1>
          <p className="page-intro">Cuéntanos algo que solo la persona dueña podría saber.</p>
          <div className="request-item-summary"><ObjectVisual item={item} compact /><span><strong>{item.name}</strong><small>{item.location} · {item.date}</small></span></div>
          <form onKeyDownCapture={(event) => { if (event.key === 'Enter' && (event.nativeEvent.isComposing || event.keyCode === 229)) event.preventDefault() }} onSubmit={handleSubmit} className="form-stack">
            <label className="form-label" htmlFor="owner-details">Rasgos que solo tú conoces <span>*</span>
              <textarea id="owner-details" value={traits} onChange={(event) => setTraits(event.target.value)} placeholder="Marca, número de serie, rayones, qué contiene…" rows={4} />
              <small>No incluyas datos personales. Esta descripción la revisa el administrador.</small>
            </label>
            <label className="check-line"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /><span>Confirmo que el objeto es mío y los datos que proporciono son correctos.</span></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="form-actions"><Button type="submit" className="primary-action" disabled={sending}>{sending ? 'Enviando…' : 'Enviar solicitud'} <ArrowRight data-icon="inline-end" /></Button><Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button></div>
          </form>
        </section>
        <aside className="form-aside"><div className="aside-icon"><ShieldCheck /></div><h3>Revisamos cada solicitud</h3><p>El administrador comparará tu descripción con el objeto antes de compartir cómo recuperarlo.</p><div className="mini-step"><span>1</span><span><strong>Envías tus datos</strong><small>Solo se comparten con el equipo ITP</small></span></div><div className="mini-step"><span>2</span><span><strong>Te avisamos el estado</strong><small>Consulta tu folio en Mis reportes</small></span></div></aside>
      </div>
    </div>
  )
}
