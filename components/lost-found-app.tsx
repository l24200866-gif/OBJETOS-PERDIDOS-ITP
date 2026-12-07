'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Archive, ArrowRight, Bell, BellDot, CheckCircle2, ChevronDown, CircleHelp, ClipboardList, FileSearch, Home, LogOut, Menu, MessageCircle, PackageSearch, Plus, Search, ShieldCheck, Users, X } from 'lucide-react'
import { MessagesView } from '@/components/messages-view'
import { AdminView } from '@/components/admin-view'
import { authClient } from '@/lib/auth-client'
import { CatalogView, ObjectDetailView, RecoveryRequestView } from '@/components/catalog-view'
import { DashboardView } from '@/components/dashboard-view'
import { HelpView } from '@/components/help-view'
import { RecordsView } from '@/components/records-view'
import { ConfirmationView, ReportForm } from '@/components/report-form'
import { markNotificationsRead } from '@/app/actions'
import { INACTIVITY_MINUTES } from '@/lib/campus'
import { APP_VERSION } from '@/lib/version'
import type { AppData, AppUser } from '@/lib/app-types'

type Role = 'student' | 'admin'
type View = 'inicio' | 'buscar' | 'detalle' | 'solicitar' | 'reportar' | 'mis-reportes' | 'mensajes' | 'ayuda' | 'admin' | 'confirmacion'

const studentNavigation = [
  { id: 'inicio', label: 'Inicio', icon: Home },
  { id: 'buscar', label: 'Buscar objetos', icon: PackageSearch },
  { id: 'reportar', label: 'Reportar objeto', icon: Plus },
  { id: 'mis-reportes', label: 'Mis reportes', icon: ClipboardList },
  { id: 'mensajes', label: 'Mensajes', icon: MessageCircle },
  { id: 'ayuda', label: 'Ayuda y cuenta', icon: CircleHelp },
]
const adminNavigation = [
  { id: 'panel', label: 'Panel de control', icon: Home },
  { id: 'validar', label: 'Revisar publicaciones', icon: FileSearch },
  { id: 'solicitudes', label: 'Solicitudes', icon: ClipboardList },
  { id: 'publicados', label: 'Objetos publicados', icon: PackageSearch },
  { id: 'mensajes', label: 'Mensajes', icon: MessageCircle },
  { id: 'archivados', label: 'Casos archivados', icon: Archive },
  { id: 'usuarios', label: 'Usuarios y categorías', icon: Users },
]
const adminViewSections: Record<string, string> = {
  'admin-panel': 'panel',
  'admin-validar': 'validar',
  'admin-solicitudes': 'solicitudes',
  'admin-publicados': 'publicados',
  'admin-mensajes': 'mensajes',
  'admin-archivados': 'archivados',
  'admin-usuarios': 'usuarios',
}
const adminViews: Record<string, View> = {
  panel: 'admin', validar: 'admin', solicitudes: 'admin', publicados: 'admin', mensajes: 'admin', archivados: 'admin', usuarios: 'admin',
}

export function LostFoundApp({ user, data }: { user: AppUser; data: AppData }) {
  const router = useRouter()
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'IT'
  const role: Role = user.role === 'admin' ? 'admin' : 'student'
  const [activeView, setActiveView] = useState<View>(role === 'admin' ? 'admin' : 'inicio')
  const [adminSection, setAdminSection] = useState('panel')
  const [selectedItemId, setSelectedItemId] = useState(data.items[0]?.id ?? '')
  const [profileOpen, setProfileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [unreadAtOpen, setUnreadAtOpen] = useState(0)
  const [openConversationId, setOpenConversationId] = useState<number | null>(null)
  const [newReference, setNewReference] = useState('')
  const [catalogSearchTerm, setCatalogSearchTerm] = useState('')
  const [confirmationKind, setConfirmationKind] = useState<'report' | 'request'>('report')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const selectedItem = data.items.find((item) => item.id === selectedItemId) || data.items[0]
  const unreadCount = data.notifications.filter((notification) => !notification.read).length
  const unreadMessages = data.conversations.reduce((total, conversation) => total + conversation.unread, 0)

  useEffect(() => {
    function focusGlobalSearch(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        document.getElementById('global-search')?.focus()
      }
    }
    window.addEventListener('keydown', focusGlobalSearch)
    return () => window.removeEventListener('keydown', focusGlobalSearch)
  }, [])

  function navigate(view: string) {
    setProfileOpen(false)
    setNotificationsOpen(false)
    setMobileMenuOpen(false)
    if (view === 'login') {
      void handleSignOut()
      return
    }
    if (view.startsWith('admin-') || view === 'admin') {
      // Un estudiante nunca puede entrar a las pantallas del administrador
      if (role !== 'admin') return
      setActiveView('admin')
      setAdminSection(adminViewSections[view] || 'panel')
      return
    }
    if (role === 'admin' && view === 'inicio') {
      setActiveView('admin')
      setAdminSection('panel')
      return
    }
    setActiveView(view as View)
    window.scrollTo({ top: 0 })
  }

  async function handleSignOut() {
    const { error } = await authClient.signOut()
    if (error) return

    router.replace('/sign-in')
    router.refresh()
  }

  // Cierra la sesión después de 15 minutos sin actividad (términos y condiciones, punto 2)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const reset = () => {
      clearTimeout(timer)
      timer = setTimeout(async () => {
        await authClient.signOut()
        router.replace('/sign-in?motivo=inactividad')
        router.refresh()
      }, INACTIVITY_MINUTES * 60 * 1000)
    }
    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'] as const
    events.forEach((name) => window.addEventListener(name, reset, { passive: true }))
    reset()
    return () => {
      clearTimeout(timer)
      events.forEach((name) => window.removeEventListener(name, reset))
    }
  }, [router])

  function finishFlow(kind: 'report' | 'request', reference: string) {
    setNewReference(reference)
    setConfirmationKind(kind)
    setActiveView('confirmacion')
    router.refresh()
  }

  function toggleNotifications() {
    const willOpen = !notificationsOpen
    setNotificationsOpen(willOpen)
    setProfileOpen(false)
    if (willOpen) setUnreadAtOpen(unreadCount)
    if (willOpen && unreadCount > 0) {
      void markNotificationsRead().then(() => router.refresh())
    }
  }

  function renderPage() {
    const selectItem = (id: string) => { setSelectedItemId(id); navigate('detalle') }
    if (activeView === 'inicio') return <DashboardView items={data.items} returnedCount={data.returnedCount} onNavigate={navigate} onSelectItem={selectItem} />
    if (activeView === 'buscar') return <CatalogView items={data.items} categories={data.categories.map((category) => category.name)} initialSearch={catalogSearchTerm} onSelectItem={selectItem} />
    if (activeView === 'detalle') return selectedItem ? <ObjectDetailView item={selectedItem} onBack={() => navigate('buscar')} onRequest={() => navigate('solicitar')} onOpenChat={(id) => { setOpenConversationId(id); router.refresh(); navigate('mensajes') }} /> : <CatalogView items={data.items} categories={data.categories.map((category) => category.name)} initialSearch={catalogSearchTerm} onSelectItem={selectItem} />
    if (activeView === 'solicitar' && selectedItem) return <RecoveryRequestView item={selectedItem} onCancel={() => navigate('detalle')} onComplete={(reference) => finishFlow('request', reference)} />
    if (activeView === 'reportar') return <ReportForm categories={data.categories.map((category) => category.name)} onCancel={() => navigate(role === 'admin' ? 'admin' : 'inicio')} onComplete={(reference) => finishFlow('report', reference)} />
    if (activeView === 'mis-reportes') return <RecordsView records={data.records} />
    if (activeView === 'ayuda') return <HelpView user={user} onNavigate={navigate} onSignOut={() => void handleSignOut()} />
    if (activeView === 'mensajes' || (activeView === 'admin' && adminSection === 'mensajes')) return <MessagesView key={openConversationId ?? 'list'} conversations={data.conversations} isAdmin={role === 'admin'} initialId={openConversationId} />
    if (activeView === 'admin' && data.admin) return <AdminView data={data.admin} categories={data.categories} section={adminSection} onSectionChange={(section) => { setAdminSection(section); setActiveView(adminViews[section] || 'admin') }} />
    if (activeView === 'confirmacion') return <ConfirmationView kind={confirmationKind} reference={newReference} onNavigate={navigate} />
    return <DashboardView items={data.items} returnedCount={data.returnedCount} onNavigate={navigate} onSelectItem={selectItem} />
  }

  const navigation = role === 'student' ? studentNavigation : adminNavigation
  const activeNavId = role === 'admin' ? adminSection : activeView
  const currentPageTitle = role === 'admin' && activeView === 'admin' ? adminNavigation.find((item) => item.id === adminSection)?.label || 'Panel' : studentNavigation.find((item) => item.id === activeView)?.label || (activeView === 'detalle' ? 'Detalle del objeto' : activeView === 'solicitar' ? 'Solicitar recuperación' : activeView === 'confirmacion' ? 'Confirmación' : 'Inicio')

  return (
    <div className={`lf-app ${role === 'admin' ? 'lf-app--admin' : ''}`}>
      <aside className={`app-sidebar ${mobileMenuOpen ? 'app-sidebar--open' : ''}`}>
        <div className="sidebar-brand"><button className="brand-lockup" onClick={() => navigate('inicio')}><span className="brand-mark brand-mark--logo"><img src="/logos/itp.webp" width={157} height={120} alt="Logo ITP" /></span><span><strong>Objetos Perdidos</strong><small>INSTITUTO TECNOLÓGICO DE PACHUCA</small></span></button><button className="sidebar-close" aria-label="Cerrar menú" onClick={() => setMobileMenuOpen(false)}><X /></button></div>
        <div className="sidebar-campus"><span className="campus-avatar">IT</span><span><strong>Campus Pachuca</strong><small>Comunidad TecNM</small></span><ChevronDown size={14} /></div>
        <p className="nav-section-label">{role === 'admin' ? 'ADMINISTRACIÓN' : 'ESPACIO ESTUDIANTIL'}</p>
        <nav className="sidebar-navigation" aria-label="Navegación principal">{navigation.map((item) => {
          const Icon = item.icon
          const isActive = role === 'admin' ? activeView === 'admin' && activeNavId === item.id : activeView === item.id || (item.id === 'buscar' && activeView === 'detalle') || (item.id === 'mis-reportes' && activeView === 'solicitar')
          const target = role === 'admin' ? `admin-${item.id}` : item.id
          return <button key={item.id} className={`nav-link ${isActive ? 'is-active' : ''}`} aria-current={isActive ? 'page' : undefined} onClick={() => navigate(target)}><Icon size={18} strokeWidth={isActive ? 2 : 1.8} /><span>{item.label}</span>{item.id === 'mensajes' && unreadMessages > 0 && <span className="nav-badge">{unreadMessages}</span>}{isActive && <span className="nav-active-mark" />}</button>
        })}</nav>
        <div className="sidebar-bottom"><div className="sidebar-reminder"><span className="reminder-icon"><ShieldCheck size={16} /></span><strong>Un campus más consciente</strong><p>Ayuda a que cada objeto vuelva a donde pertenece.</p></div><div className="sidebar-user"><span className="user-avatar">{initials}</span><span><strong>{user.name}</strong><small>{role === 'admin' ? 'Administrador' : user.program || 'Estudiante'} · {user.username}</small></span><button aria-label="Opciones de cuenta" onClick={() => setProfileOpen(!profileOpen)}><MoreIcon /></button></div></div>
      </aside>
      {mobileMenuOpen && <button className="mobile-backdrop" aria-label="Cerrar navegación" onClick={() => setMobileMenuOpen(false)} />}
      <div className="app-main">
        <header className="topbar"><div className="topbar-leading"><button className="mobile-menu-button" aria-label="Abrir menú" onClick={() => setMobileMenuOpen(true)}><Menu /></button><div className="breadcrumbs"><span>ITP</span><span className="breadcrumb-divider">/</span><strong>{currentPageTitle}</strong></div></div><div className="topbar-tools"><form className="topbar-search" onKeyDownCapture={(event) => { if (event.key === 'Enter' && (event.nativeEvent.isComposing || event.keyCode === 229)) event.preventDefault() }} onSubmit={(event) => { event.preventDefault(); navigate('buscar') }}><Search size={17} /><label className="sr-only" htmlFor="global-search">Buscar objetos del campus</label><input id="global-search" value={catalogSearchTerm} onChange={(event) => setCatalogSearchTerm(event.target.value)} placeholder="Buscar en el campus" /><kbd>⌘ K</kbd></form><div className="topbar-popover-wrap"><button className={`topbar-icon-button ${notificationsOpen ? 'is-open' : ''}`} aria-label="Notificaciones" aria-expanded={notificationsOpen} onClick={toggleNotifications}>{notificationsOpen ? <BellDot /> : <Bell />}{unreadCount > 0 && <span className="notification-dot" />}</button>{notificationsOpen && <div className="notification-popover"><div className="popover-heading"><strong>Notificaciones</strong><span>{unreadAtOpen > 0 ? `${unreadAtOpen} ${unreadAtOpen === 1 ? 'nueva' : 'nuevas'}` : 'Al día'}</span></div>{data.notifications.length === 0 && <div className="notification-entry"><span><small>Aún no tienes notificaciones. Aquí verás los cambios de tus reportes y solicitudes.</small></span></div>}{data.notifications.slice(0, 5).map((notification) => <div className="notification-entry" key={notification.id}><span className={`notification-symbol ${notification.title.includes('rechaz') ? 'notification-symbol--gold' : ''}`}>{notification.title.includes('rechaz') ? <X size={16} /> : <CheckCircle2 size={16} />}</span><span><strong>{notification.title}</strong><small>{notification.message}</small><time>{notification.time}</time></span></div>)}{role === 'student' && <button className="popover-link" onClick={() => navigate('mis-reportes')}>Ver mi actividad <ArrowRight size={14} /></button>}</div>}</div><div className="topbar-popover-wrap"><button className={`profile-trigger ${profileOpen ? 'is-open' : ''}`} aria-expanded={profileOpen} onClick={() => { setProfileOpen(!profileOpen); setNotificationsOpen(false) }}><span className="user-avatar user-avatar--small">{initials}</span><span className="profile-label"><strong>{user.name}</strong><small>{role === 'admin' ? 'Administrador' : user.program || 'Estudiante'}</small></span><ChevronDown size={15} /></button>{profileOpen && <div className="profile-popover"><div className="popover-user"><span className="user-avatar">{initials}</span><span><strong>{user.name}</strong><small>{user.email}</small></span></div><div className="popover-divider" /><button onClick={() => navigate('ayuda')}><CircleHelp size={16} /> Ayuda y cuenta</button><button className="sign-out-link" onClick={() => void handleSignOut()}><LogOut size={16} /> Cerrar sesión</button></div>}</div></div></header>
        <main className="main-viewport">{renderPage()}</main>
        <footer className="sii-footer">
          <img src="/logos/tecnm.webp" width={68} height={96} alt="TecNM" />
          <p><strong>Tecnológico Nacional de México · Campus Pachuca</strong><span>Sistema de Objetos Perdidos y Encontrados · Versión {APP_VERSION}</span></p>
        </footer>
        <nav className="mobile-bottom-nav" aria-label="Navegación móvil">{(role === 'student' ? studentNavigation.slice(0, 4) : adminNavigation.slice(0, 4)).map((item) => { const Icon = item.icon; const active = role === 'admin' ? adminSection === item.id : activeView === item.id; return <button key={item.id} className={active ? 'active' : ''} onClick={() => navigate(role === 'admin' ? `admin-${item.id}` : item.id)}><Icon size={19} /><span>{item.id === 'mis-reportes' ? 'Actividad' : item.id === 'reportar' ? 'Reportar' : item.label.replace(' objetos', '')}</span></button> })}</nav>
      </div>
    </div>
  )
}

function MoreIcon() {
  return <span className="more-dots" aria-hidden="true"><i /><i /><i /></span>
}
