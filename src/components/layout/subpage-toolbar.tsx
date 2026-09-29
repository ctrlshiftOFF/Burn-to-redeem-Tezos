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
  /** Short page name for the mobile app-bar center (and desktop when no secondary). */
  title: string
  /**
   * Campaigns tabs, etc.
   * Mobile: full-width row below the app-bar actions.
   * `sm+`: centered in the single-row bar.
   */
  secondary?: ReactNode
  isConnected: boolean
  isConnecting: boolean
  userAddress: string | null
  onConnect: () => void
  onDisconnect: () => void
}

function ToolbarTitle({ title }: { title: string }) {
  return (
    <span
      data-toolbar="title"
      className={`${LCD_CHROME_HEADER_TEXT} truncate text-[#65ff63]`}
    >
      {title}
    </span>
  )
}

/**
 * Subpage HUD — mobile app bar (Back · Title · Connect) + optional secondary row.
 * Desktop: one row Home | secondary-or-title | wallet.
 * Title/secondary each mount once per breakpoint (separate nodes, not reused elements).
 */
export function SubpageToolbar({
  title,
  secondary,
  isConnected,
  isConnecting,
  userAddress,
  onConnect,
  onDisconnect,
}: SubpageToolbarProps) {
  const walletCluster = (
    <div data-toolbar="wallet" className="flex shrink-0 items-center gap-2">
      {isConnected && userAddress ? (
        <>
          <span
            className={`hidden border ${LCD_SURFACE_BORDER} bg-black/40 px-3 py-1.5 font-mono ${LCD_CHROME_HEADER_TEXT} text-zinc-400 sm:inline-block`}
            title={userAddress}
          >
            {shortenHudAddress(userAddress)}
          </span>
          <button
            type="button"
            onClick={onDisconnect}
            className={`${LCD_BUTTON_SECONDARY} min-h-11 px-3 py-1.5 sm:min-h-0`}
          >
            Disconnect
          </button>
        </>
      ) : (
        <button
          type="button"
          disabled={isConnecting}
          onClick={onConnect}
          className={`${LCD_BUTTON_PRIMARY} min-h-11 px-3 py-1.5 disabled:opacity-50 sm:min-h-0`}
        >
          {isConnecting ? 'Connecting…' : 'Connect'}
        </button>
      )}
    </div>
  )

  return (
    <ChromeBar
      inset
      innerClassName="flex flex-col gap-2 px-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4"
    >
      {/*
        Mobile: DOM order Home | title | wallet (no flex order on xs).
        Desktop: sm:contents unwraps; sm:order-* → Home | secondary/title | wallet.
      */}
      <div className="flex items-center justify-between gap-2 sm:contents">
        <Link
          href="/"
          data-toolbar="home"
          className={`shrink-0 sm:order-1 ${LCD_CHROME_LINK} text-[10px] uppercase tracking-[0.15em] sm:tracking-[0.2em] sm:text-xs`}
        >
          ← Home
        </Link>
        <div className="min-w-0 flex-1 text-center sm:hidden">
          <ToolbarTitle title={title} />
        </div>
        <div className="shrink-0 sm:order-3">{walletCluster}</div>
      </div>

      {secondary ? (
        <div className="flex w-full justify-center sm:order-2 sm:min-w-0 sm:flex-1">
          {secondary}
        </div>
      ) : (
        <div className="hidden min-w-0 flex-1 justify-center sm:order-2 sm:flex">
          <ToolbarTitle title={title} />
        </div>
      )}
    </ChromeBar>
  )
}
