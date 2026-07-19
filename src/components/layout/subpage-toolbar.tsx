'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { ChromeBar } from '@/components/layout/chrome-bar'
import {
  LCD_BUTTON_PRIMARY,
  LCD_BUTTON_SECONDARY,
  LCD_CHROME_HEADER_TEXT,
  LCD_CHROME_LINK,
  LCD_SURFACE_BORDER,
  shortenHudAddress,
} from '@/lib/lcd-chrome'

interface SubpageToolbarProps {
  center: ReactNode
  isConnected: boolean
  isConnecting: boolean
  userAddress: string | null
  onConnect: () => void
  onDisconnect: () => void
}

export function SubpageToolbar({
  center,
  isConnected,
  isConnecting,
  userAddress,
  onConnect,
  onDisconnect,
}: SubpageToolbarProps) {
  return (
    <ChromeBar inset innerClassName="flex flex-wrap items-center justify-between gap-3 px-4">
      <Link
        href="/"
        className={`${LCD_CHROME_LINK} shrink-0 text-[10px] uppercase tracking-[0.2em] sm:text-xs`}
      >
        ← Home
      </Link>

      <div className="flex min-w-0 flex-1 justify-center">{center}</div>

      <div className="flex shrink-0 items-center gap-2">
        {isConnected && userAddress ? (
          <>
            <span
              className={`inline-block border ${LCD_SURFACE_BORDER} bg-black/40 px-3 py-1.5 font-mono ${LCD_CHROME_HEADER_TEXT} text-zinc-400`}
              title={userAddress}
            >
              {shortenHudAddress(userAddress)}
            </span>
            <button
              type="button"
              onClick={onDisconnect}
              className={`${LCD_BUTTON_SECONDARY} py-1.5`}
            >
              Disconnect
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={isConnecting}
            onClick={onConnect}
            className={`${LCD_BUTTON_PRIMARY} py-1.5 disabled:opacity-50`}
          >
            {isConnecting ? 'Connecting…' : 'Connect'}
          </button>
        )}
      </div>
    </ChromeBar>
  )
}
