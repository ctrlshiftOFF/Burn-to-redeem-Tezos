'use client'

import type { ReactNode } from 'react'
import { LCD_SURFACE_BORDER, LCD_SURFACE_GLASS } from '@/lib/lcd-chrome'

interface ChromeBarProps {
  position?: 'top' | 'bottom'
  children: ReactNode
  className?: string
  innerClassName?: string
}

export function ChromeBar({
  position = 'top',
  children,
  className = '',
  innerClassName = '',
}: ChromeBarProps) {
  const edgeBorder = position === 'top' ? 'border-b' : 'border-t'

  return (
    <div
      className={`shrink-0 ${edgeBorder} ${LCD_SURFACE_BORDER} ${LCD_SURFACE_GLASS} px-4 py-3 backdrop-blur-sm ${className}`}
    >
      <div className={`mx-auto w-full max-w-4xl ${innerClassName}`}>{children}</div>
    </div>
  )
}
