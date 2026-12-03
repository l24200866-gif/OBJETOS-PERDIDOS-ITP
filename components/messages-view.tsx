'use client'

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, CheckCircle2, Handshake, Headset, MessageCircle, PackageCheck, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { confirmReceived, confirmRecovered, getConversation, markHandedOver, sendMessage, startSupportConversation } from '@/app/actions'
import type { ChatDetail, ConversationSummary } from '@/lib/app-types'

const REFRESH_MS = 4000

export function MessagesView({ conversations, isAdmin, initialId }: { conversations: ConversationSummary[]; isAdmin: boolean; initialId?: number | null }) {
  const router = useRouter()
  const [selectedId, setSelectedId] = useState<number | null>(initialId ?? null)
  const [chat, setChat] = useState<ChatDetail | null>(null)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [sending, setSending] = useState(false)
  const [filter, setFilter] = useState<'open' | 'all'>('open')
  const bottomRef = useRef<HTMLDivElement>(null)
  const lastCount = useRef(0)

  const load = useCallback(async (id: number) => {
    const result = await getConversation(id)
    if (result.ok) {
      setChat(result.chat)
      setError('')
    } else {
      setError(result.error)
    }
  }, [])

  // Carga la conversación elegida y la actualiza cada pocos segundos
  useEffect(() => {
    if (!selectedId) return
    setChat(null)
    lastCount.current = 0
    void load(selectedId).then(() => router.refresh())
    const timer = setInterval(() => void load(selectedId), REFRESH_MS)
    return () => clearInterval(timer)
  }, [selectedId, load, router])

  useEffect(() => {
    if (chat && chat.messages.length !== lastCount.current) {
      lastCount.current = chat.messages.length
      bottomRef.current?.scrollIntoView({ block: 'end' })
    }
  }, [chat])

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedId || !draft.trim()) return
    setSending(true)
    setError('')
    try {
      const result = await sendMessage(selectedId, draft)
      if (!result.ok) {
        setError(result.error)
        return
      }
      setDraft('')
      await load(selectedId)
      router.refresh()
    } catch {
      setError('No se pudo enviar el mensaje. Revisa tu conexión.')
    } finally {
      setSending(false)
    }
  }

  async function handleAction(action: (id: number) => Promise<{ ok: true; message?: string } | { ok: false; error: string }>) {
    if (!selectedId) return
    setSending(true)
    setError('')
    setNotice('')
    try {
      const result = await action(selectedId)
      if (!result.ok) setError(result.error)
      else if (result.message) setNotice(result.message)
      await load(selectedId)
      router.refresh()
    } finally {
      setSending(false)
    }
  }

  async function openSupport() {
    setError('')
    const result = await startSupportConversation()
    if (!result.ok) {
      setError(result.error)
      return
    }
    setFilter('all')
    setSelectedId(result.id)
    router.refresh()
  }

  const visible = conversations.filter((conversation) => filter === 'all' || conversation.status === 'open' || conversation.id === selectedId)
  const canWrite = chat?.status === 'open'

  return (
    <div className="page-content messages-page">
      <div className="page-title-row"><div><p className="eyebrow">COMUNICACIÓN</p><h1>Mensajes</h1><p className="page-intro">{isAdmin ? 'Conversaciones de entregas y dudas de los estudiantes.' : 'Coordina la entrega de tus objetos y habla con la administración.'}</p></div>{!isAdmin && <Button className="primary-action" onClick={() => void openSupport()}><Headset data-icon="inline-start" /> Escribir a la administración</Button>}</div>

      <div className={`messages-layout ${selectedId ? 'has-selection' : ''}`}>
        <aside className="conversation-list">
          <div className="conversation-filter"><button className={filter === 'open' ? 'active' : ''} onClick={() => setFilter('open')}>Abiertas</button><button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>Todas</button></div>
          {visible.length === 0 && <p className="queue-empty">{conversations.length === 0 ? (isAdmin ? 'Todavía no hay conversaciones.' : 'Aún no tienes conversaciones. Cuando aprueben una solicitud tuya, aquí se abrirá el chat de entrega.') : 'No hay conversaciones abiertas.'}</p>}
          {visible.map((conversation) => (
            <button key={conversation.id} className={`conversation-item ${selectedId === conversation.id ? 'is-active' : ''}`} onClick={() => setSelectedId(conversation.id)}>
              <span className={`conversation-icon ${conversation.kind !== 'support' ? 'is-delivery' : ''}`}>{conversation.kind !== 'support' ? <Handshake size={17} /> : <Headset size={17} />}</span>
              <span className="conversation-text"><strong>{conversation.title}</strong><small>{conversation.lastMessage || 'Sin mensajes'}</small></span>
              <span className="conversation-meta"><small>{conversation.lastAt}</small>{conversation.unread > 0 && <span className="unread-badge">{conversation.unread}</span>}{conversation.status === 'closed' && <small className="closed-tag">Cerrada</small>}</span>
            </button>
          ))}
        </aside>

        <section className="chat-panel">
          {!selectedId && <div className="chat-empty"><MessageCircle size={32} /><p>Elige una conversación para ver los mensajes.</p></div>}
          {selectedId && !chat && <div className="chat-empty"><p>{error || 'Cargando conversación…'}</p></div>}
          {selectedId && chat && <>
            <header className="chat-header">
              <button className="chat-back" onClick={() => setSelectedId(null)} aria-label="Volver a la lista"><ArrowLeft size={18} /></button>
              <span><strong>{chat.title}</strong><small>{chat.members.join(' · ')}{chat.itemFolio ? ` · ${chat.itemFolio}` : ''}</small></span>
              {chat.kind === 'delivery' && chat.status === 'open' && chat.myRole === 'owner' && chat.claimStatus === 'approved' && <Button size="sm" disabled={sending} onClick={() => void handleAction(confirmReceived)}><PackageCheck data-icon="inline-start" /> Ya lo recibí</Button>}
              {chat.kind === 'contact' && chat.status === 'open' && chat.myRole === 'owner' && <Button size="sm" disabled={sending} onClick={() => void handleAction(confirmRecovered)}><PackageCheck data-icon="inline-start" /> Ya lo recuperé</Button>}
              {chat.kind !== 'support' && chat.status === 'open' && chat.myRole === 'finder' && <Button size="sm" variant="outline" disabled={sending} onClick={() => void handleAction(markHandedOver)}><Handshake data-icon="inline-start" /> Ya lo entregué</Button>}
            </header>
            <div className="chat-messages">
              {chat.messages.map((message) => message.system
                ? <p key={message.id} className="chat-system">{message.body}<time>{message.time}</time></p>
                : <div key={message.id} className={`chat-bubble ${message.mine ? 'is-mine' : ''} ${message.isAdmin && !message.mine ? 'is-admin' : ''}`}>
                    {!message.mine && <strong>{message.author}</strong>}
                    <p>{message.body}</p>
                    <time>{message.time}</time>
                  </div>)}
              <div ref={bottomRef} />
            </div>
            {notice && <p className="inline-success chat-notice"><CheckCircle2 size={15} /> {notice}</p>}
            {error && <p className="form-error chat-notice" role="alert">{error}</p>}
            {canWrite
              ? <form className="chat-input" onSubmit={handleSend}><textarea value={draft} maxLength={1000} rows={2} placeholder="Escribe un mensaje… (no compartas contraseñas ni datos bancarios)" onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit() } }} /><Button type="submit" disabled={sending || !draft.trim()} aria-label="Enviar mensaje"><Send data-icon="inline-start" /> Enviar</Button></form>
              : <p className="chat-closed">Esta conversación está cerrada.</p>}
          </>}
        </section>
      </div>
    </div>
  )
}
