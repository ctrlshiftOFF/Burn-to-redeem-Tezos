'use client'

import type { ReactNode } from 'react'
import { LCD_SURFACE_BORDER, LCD_SURFACE_GLASS } from '@/lib/lcd-chrome'

/** Matches subpage content column (`wizard`, `campaigns`). */
export const CHROME_BAR_INSET_MAX = 'max-w-4xl'

interface ChromeBarProps {
  position?: 'top' | 'bottom'
  children: ReactNode
  className?: string
  innerClassName?: string
  /** Lighter bar for home footer and similar ambient chrome. */
  subtle?: boolean
  /** Centered panel aligned with subpage content instead of full viewport width. */
  inset?: boolean
}

export function ChromeBar({
  position = 'top',
  children,
  className = '',
  innerClassName = '',
  subtle = false,
  inset = false,
}: ChromeBarProps) {
  const edgeBorder = position === 'top' ? 'border-b' : 'border-t'
  const fullWidthSurface = subtle
    ? `${edgeBorder} border-[#65ff63]/10 bg-black/30 py-2`
    : `${edgeBorder} ${LCD_SURFACE_BORDER} ${LCD_SURFACE_GLASS} py-3`
  const insetSurface = subtle
    ? `border border-[#65ff63]/10 bg-black/30 py-2`
    : `border ${LCD_SURFACE_BORDER} ${LCD_SURFACE_GLASS} py-3`

  if (inset) {
    return (
      <div className={`shrink-0 mx-auto w-full ${CHROME_BAR_INSET_MAX} px-4 ${className}`}>
        <div className={`w-full backdrop-blur-sm ${insetSurface} ${innerClassName}`}>
          {children}
        </div>
      </div>
    )
  }

  return (
    <div className={`shrink-0 px-4 backdrop-blur-sm ${fullWidthSurface} ${className}`}>
      <div className={`mx-auto w-full ${CHROME_BAR_INSET_MAX} ${innerClassName}`}>{children}</div>
    </div>
  )
}
