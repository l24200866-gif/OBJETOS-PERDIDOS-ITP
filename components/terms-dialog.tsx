'use client'

import { useEffect } from 'react'
import { Download, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TERMS_PDF_URL, TermsContent } from '@/components/terms-content'

// Ventana para leer los términos; opcionalmente con botón "Acepto"
export function TermsDialog({ open, onClose, onAccept }: { open: boolean; onClose: () => void; onAccept?: () => void }) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="terms-overlay" role="dialog" aria-modal="true" aria-label="Términos y condiciones" onClick={onClose}>
      <div className="terms-dialog" onClick={(event) => event.stopPropagation()}>
        <button className="terms-close" onClick={onClose} aria-label="Cerrar"><X size={18} /></button>
        <div className="terms-scroll"><TermsContent /></div>
        <div className="terms-actions">
          <a className="text-link" href={TERMS_PDF_URL} target="_blank" rel="noreferrer" download><Download size={15} /> Descargar PDF</a>
          {onAccept ? <Button onClick={() => { onAccept(); onClose() }}>He leído y acepto</Button> : <Button variant="outline" onClick={onClose}>Cerrar</Button>}
        </div>
      </div>
    </div>
  )
}
