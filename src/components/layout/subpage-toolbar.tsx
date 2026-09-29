'use client'

import Link from 'next/link'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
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

/**
 * Subpage HUD: Home + optional center (tabs/title) + wallet.
 * Mobile stacks actions and center so a connected wallet cannot crush
 * the center column (flex-1 min-w-0 overflow) over ← Home.
 */
export function SubpageToolbar({
  center,
  isConnected,
  isConnecting,
  userAddress,
  onConnect,
  onDisconnect,
}: SubpageToolbarProps) {
  const rootRef = useRef<HTMLDivElement | null>(null)

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    const home = root.querySelector<HTMLElement>('[data-toolbar="home"]')
    const tabs = root.querySelector<HTMLElement>('[role="tablist"]')
    const wallet = root.querySelector<HTMLElement>('[data-toolbar="wallet"]')
    function box(el: HTMLElement | null) {
      if (!el) return null
      const r = el.getBoundingClientRect()
      return {
        left: Math.round(r.left),
        right: Math.round(r.right),
        top: Math.round(r.top),
        bottom: Math.round(r.bottom),
        w: Math.round(r.width),
        h: Math.round(r.height),
      }
    }
    function hit(
      a: ReturnType<typeof box>,
      b: ReturnType<typeof box>,
    ) {
      if (!a || !b) return false
      const ox = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
      const oy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
      return ox > 2 && oy > 2
    }
    const homeBox = box(home)
    const tabsBox = box(tabs)
    const walletBox = box(wallet)
    // #region agent log
    fetch('http://127.0.0.1:7477/ingest/de49f23b-592b-4b96-b520-f80f087f445a', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Debug-Session-Id': '236fe6',
      },
      body: JSON.stringify({
        sessionId: '236fe6',
        runId: 'post-fix',
        hypothesisId: 'P5',
        location: 'subpage-toolbar.tsx:measure',
        message: 'toolbar overlap check',
        data: {
          vw: window.innerWidth,
          connected: isConnected,
          home: homeBox,
          tabs: tabsBox,
          wallet: walletBox,
          homeVsTabs: hit(homeBox, tabsBox),
          tabsVsWallet: hit(tabsBox, walletBox),
        },
        timestamp: Date.now(),
      }),
    }).catch(() => {})
    // #endregion
  }, [isConnected, userAddress, center])

  const walletCluster = (
    <div
      data-toolbar="wallet"
      className="flex shrink-0 items-center gap-2"
    >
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
    <div ref={rootRef}>
      <ChromeBar
        inset
        innerClassName="flex flex-col gap-3 px-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4"
      >
        {/* Mobile: Home | wallet on one row. Desktop: dissolve into row via contents. */}
        <div className="flex items-center justify-between gap-2 sm:contents">
          <Link
            href="/"
            data-toolbar="home"
            className={`order-1 shrink-0 ${LCD_CHROME_LINK} text-[10px] uppercase tracking-[0.2em] sm:text-xs`}
          >
            ← Home
          </Link>
          <div className="order-3 sm:order-3">{walletCluster}</div>
        </div>

        <div className="order-2 flex w-full justify-center sm:min-w-0 sm:flex-1">
          {center}
        </div>
      </ChromeBar>
    </div>
  )
}
