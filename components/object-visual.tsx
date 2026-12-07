'use client'

import { useState } from 'react'
import { Backpack, Calculator, CreditCard, HardDrive, Headphones, KeyRound, Package } from 'lucide-react'
import type { FoundItem } from '@/lib/lost-found-data'

const itemIcons = {
  credential: CreditCard,
  usb: HardDrive,
  calculator: Calculator,
  backpack: Backpack,
  headphones: Headphones,
  keys: KeyRound,
  other: Package,
}

export function ObjectVisual({ item, compact = false }: { item: Pick<FoundItem, 'kind' | 'color' | 'name'> & { image?: string | null }; compact?: boolean }) {
  const Icon = itemIcons[item.kind] ?? Package
  const [imageFailed, setImageFailed] = useState(false)
  const showImage = Boolean(item.image) && !imageFailed

  return (
    <div className={`object-visual object-visual--${item.color}${compact ? ' object-visual--compact' : ''}${showImage ? ' object-visual--image' : ''}`}>
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="object-visual__image" src={item.image ?? undefined} width={480} height={360} decoding="async" alt={item.name} loading="lazy" onError={() => setImageFailed(true)} />
      ) : (
        <>
          <span className="object-visual__glow" aria-hidden="true" />
          <span className="object-visual__icon" aria-hidden="true"><Icon strokeWidth={1.5} /></span>
        </>
      )}
      {!compact && <span className="object-visual__caption">{item.name}</span>}
    </div>
  )
}
