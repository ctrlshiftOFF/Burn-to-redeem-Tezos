'use client'

import type { ReactNode } from 'react'
import { LCD_SURFACE_BORDER, LCD_SURFACE_GLASS } from '@/lib/lcd-chrome'

interface ChromeBarProps {
  position?: 'top' | 'bottom'
  children: ReactNode
  className?: string
  innerClassName?: string
  /** Lighter bar for home footer and similar ambient chrome. */
  subtle?: boolean
}

export function ChromeBar({
  position = 'top',
  children,
  className = '',
  innerClassName = '',
  subtle = false,
}: ChromeBarProps) {
  const edgeBorder = position === 'top' ? 'border-b' : 'border-t'
  const surface = subtle
    ? `${edgeBorder} border-[#65ff63]/10 bg-black/30 py-2`
    : `${edgeBorder} ${LCD_SURFACE_BORDER} ${LCD_SURFACE_GLASS} py-3`

  return (
    <div
      className={`shrink-0 px-4 backdrop-blur-sm ${surface} ${className}`}
    >
      <div className={`mx-auto w-full max-w-4xl ${innerClassName}`}>{children}</div>
    </div>
  )
}
