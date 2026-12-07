'use client'

import { useEffect, useState } from 'react'
import { ExternalLink, FileText } from 'lucide-react'

// Muestra una imagen o un PDF guardado como data URL (el PDF se abre en una pestaña nueva)
export function DocumentPreview({ source, label }: { source: string; label: string }) {
  const isPdf = source.startsWith('data:application/pdf')
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!isPdf) return
    try {
      const base64 = source.split(',')[1] ?? ''
      const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
      const objectUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
      setUrl(objectUrl)
      return () => URL.revokeObjectURL(objectUrl)
    } catch {
      setUrl(null)
    }
  }, [isPdf, source])

  if (!isPdf) return <a href={source} target="_blank" rel="noreferrer" className="document-image-link"><img src={source} alt={label} width={900} height={600} loading="lazy" decoding="async" /></a>
  return (
    <div className="document-pdf">
      <FileText size={32} />
      <strong>Documento en PDF</strong>
      {url ? <a className="text-link" href={url} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Abrir PDF</a> : <small>Preparando…</small>}
    </div>
  )
}
