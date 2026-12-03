'use client'

import { useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight, BellRing, BookOpenCheck, Check, Clock3, Compass, Search, ShieldCheck, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { CatalogItem } from '@/lib/app-types'
import { ObjectVisual } from '@/components/object-visual'

type DashboardViewProps = {
  items: CatalogItem[]
  returnedCount: number
  onNavigate: (view: string) => void
  onSelectItem: (id: string) => void
}

function getGreeting(hour: number) {
  if (hour < 12) return 'Buenos días'
  if (hour < 19) return 'Buenas tardes'
  return 'Buenas noches'
}

export function DashboardView({ items, returnedCount, onNavigate, onSelectItem }: DashboardViewProps) {
  const [greeting, setGreeting] = useState('Hola')
  const [today, setToday] = useState('')

  useEffect(() => {
    const now = new Date()
    setGreeting(getGreeting(now.getHours()))
    setToday(now.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(',', '').toUpperCase())
  }, [])

  return (
    <div className="page-content dashboard-page">
      <div className="welcome-row">
        <div>
          <p className="eyebrow">{today || 'PORTAL DE OBJETOS PERDIDOS'}</p>
          <h1>{greeting} <span className="wave-mark" aria-hidden="true"><Sparkles /></span></h1>
          <p className="page-intro">Un campus conectado siempre encuentra el camino de vuelta.</p>
        </div>
        <Button className="primary-action" onClick={() => onNavigate('reportar')}>
          Reportar un objeto <ArrowRight data-icon="inline-end" />
        </Button>
      </div>

      <section className="welcome-banner" aria-label="¿Perdiste algo en el campus?">
        <div className="banner-copy">
          <span className="banner-kicker"><Sparkles size={14} /> TU COMUNIDAD TE AYUDA</span>
          <h2>Lo que se pierde,<br />puede volver a casa.</h2>
          <p>Explora los objetos encontrados en el campus o ayúdanos a devolver algo que encontraste.</p>
          <div className="banner-actions">
            <Button className="banner-button" onClick={() => onNavigate('buscar')}>
              <Search data-icon="inline-start" /> Explorar objetos
            </Button>
            <span className="banner-note"><ShieldCheck size={15} /> Tus datos están protegidos</span>
          </div>
        </div>
        <div className="banner-visual" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="banner-object-card">
            <span className="floating-card floating-card--top"><Check size={13} /> Devuelto</span>
            <div className="banner-object-icon"><BookOpenCheck strokeWidth={1.25} /></div>
            <span className="banner-object-label">Una historia que<br />volvió a casa</span>
          </div>
          <span className="floating-card floating-card--bottom"><Compass size={14} /> En el campus</span>
        </div>
        <div className="banner-stats">
          <span className="banner-stats-number">{returnedCount.toLocaleString('es-MX')}</span>
          <span>{returnedCount === 1 ? 'objeto devuelto' : 'objetos devueltos'}<br />a sus dueños</span>
        </div>
      </section>

      <div className="section-heading quick-heading">
        <div><p className="eyebrow">¿QUÉ NECESITAS?</p><h2>Un buen lugar para empezar</h2></div>
        <button className="text-link" onClick={() => onNavigate('ayuda')}>Cómo funciona <ArrowUpRight size={15} /></button>
      </div>

      <div className="quick-actions">
        <button className="quick-card quick-card--search" onClick={() => onNavigate('buscar')}>
          <span className="quick-icon"><Search /></span>
          <span className="quick-card-copy"><strong>Buscar algo</strong><small>Revisa lo que encontramos</small></span>
          <ArrowRight className="quick-arrow" size={17} />
        </button>
        <button className="quick-card quick-card--report" onClick={() => onNavigate('reportar')}>
          <span className="quick-icon"><BellRing /></span>
          <span className="quick-card-copy"><strong>Perdí un objeto</strong><small>Cuéntanos qué pasó</small></span>
          <ArrowRight className="quick-arrow" size={17} />
        </button>
        <button className="quick-card quick-card--found" onClick={() => onNavigate('reportar')}>
          <span className="quick-icon"><Check /></span>
          <span className="quick-card-copy"><strong>Encontré algo</strong><small>Ayuda a que vuelva a casa</small></span>
          <ArrowRight className="quick-arrow" size={17} />
        </button>
      </div>

      <div className="section-heading recent-heading">
        <div><p className="eyebrow">NUEVOS HALLAZGOS</p><h2>Encontrados recientemente</h2></div>
        <button className="text-link" onClick={() => onNavigate('buscar')}>Ver catálogo <ArrowRight size={15} /></button>
      </div>
      <div className="recent-items">
        {items.length === 0 && <p className="page-intro">Por ahora no hay objetos en el catálogo. Cuando el administrador publique uno, aparecerá aquí.</p>}
        {items.filter((item) => item.itemType === 'found').slice(0, 4).map((item) => (
          <button className="recent-item" key={item.id} onClick={() => onSelectItem(item.id)}>
            <ObjectVisual item={item} compact />
            <span className="recent-item-info">
              <span className="recent-item-title">{item.name}</span>
              <span className="recent-item-meta">{item.location.split(' · ')[0]}</span>
              <span className="item-state"><span /> Disponible · {item.date.split(',')[0]}</span>
            </span>
            <ArrowUpRight className="recent-item-arrow" size={16} />
          </button>
        ))}
      </div>

      <section className="dashboard-footer-note">
        <div className="footer-note-icon"><Clock3 size={17} /></div>
        <p><strong>¿Ya hiciste un reporte?</strong> Puedes revisar su estado en cualquier momento.</p>
        <button className="text-link" onClick={() => onNavigate('mis-reportes')}>Ver mis reportes <ArrowRight size={14} /></button>
      </section>
    </div>
  )
}
