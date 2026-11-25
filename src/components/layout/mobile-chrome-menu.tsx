'use client'

import { useEffect, useId, useState, useSyncExternalStore, type ReactNode } from 'react'
import { getObjktApiDocsUrl, SITE_LINKS } from '@/lib/site-links'
import {
  LCD_CHROME_LINK,
  LCD_CHROME_MOBILE_SIDE_BTN,
  LCD_CHROME_MOBILE_SIDE_LEFT,
} from '@/lib/lcd-chrome'
import {
  getMobileTerminalPowerSnapshot,
  subscribeMobileTerminalPower,
} from '@/lib/mobile-terminal-power-bridge'

/**
 * Mobile-only chrome menu (top-left). Holds secondary links that live in the
 * desktop footer — never shown on desktop layouts. When the mobile terminal is
 * mounted and powered, also offers Power off.
 */
export function MobileChromeMenu({
  leading,
  placement = 'overlay',
}: {
  /** Wallet control or other actions, shown above the site links. */
  leading?: ReactNode
  /** `inline` sits in a flow bar. `overlay` is the absolute HUD button. */
  placement?: 'overlay' | 'inline'
}) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const objktApiDocsUrl = getObjktApiDocsUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL)
  const power = useSyncExternalStore(
    subscribeMobileTerminalPower,
    getMobileTerminalPowerSnapshot,
    () => null,
  )

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className={placement === 'inline' ? 'relative' : undefined}>
      <button
        type="button"
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className={`${placement === 'inline' ? 'relative' : `absolute ${LCD_CHROME_MOBILE_SIDE_LEFT}`} ${LCD_CHROME_MOBILE_SIDE_BTN} border-[#65ff63]/20 text-[#65ff63]/80 hover:border-[#65ff63]/40 hover:text-[#65ff63]`}
      >
        <span aria-hidden className="flex flex-col items-center gap-[5px]">
          <span className="block h-px w-3.5 bg-current" />
          <span className="block h-px w-3.5 bg-current" />
          <span className="block h-px w-3.5 bg-current" />
        </span>
      </button>

      {open ? (
        <div className={placement === 'inline' ? 'pointer-events-auto' : 'pointer-events-auto absolute inset-0 z-[55]'}>
          <button
            type="button"
            aria-label="Dismiss menu"
            className={placement === 'inline' ? 'fixed inset-0 z-20 cursor-default bg-transparent' : 'absolute inset-0 bg-black/50'}
            onClick={() => setOpen(false)}
          />
          <div
            id={panelId}
            role="dialog"
            aria-modal="true"
            aria-label="Site links"
            className={
              placement === 'inline'
                ? 'absolute left-0 top-full z-30 mt-2 max-h-[calc(100dvh-8rem)] w-[min(16rem,calc(100vw-4.5rem))] overflow-y-auto border border-[#65ff63]/25 bg-black/95 p-3'
                : 'absolute left-3 top-14 w-[min(16rem,calc(100vw-1.5rem))] border border-[#65ff63]/25 bg-black/90 p-3 backdrop-blur-sm sm:left-4 sm:top-[3.75rem]'
            }
          >
            <nav className="flex max-w-full flex-col gap-3 font-mono text-[11px] uppercase tracking-[0.15em]">
              {leading ? <div className="min-w-0" onClick={() => setOpen(false)}>{leading}</div> : null}
              {power?.systemPowered ? (
                <button
                  type="button"
                  className={`${LCD_CHROME_LINK} text-left text-red-400 hover:text-red-300`}
                  onClick={() => {
                    setOpen(false)
                    power.toggleSystemPower()
                  }}
                >
                  Power off
                </button>
              ) : null}
              <a
                href={SITE_LINKS.github}
                target="_blank"
                rel="noopener noreferrer"
                className={LCD_CHROME_LINK}
                onClick={() => setOpen(false)}
              >
                GitHub
              </a>
              <a
                href={objktApiDocsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={LCD_CHROME_LINK}
                onClick={() => setOpen(false)}
              >
                Collection index · Objkt API
              </a>
              <a
                href={SITE_LINKS.x}
                target="_blank"
                rel="noopener noreferrer"
                className={LCD_CHROME_LINK}
                onClick={() => setOpen(false)}
              >
                created by @ctrlshiftoff
              </a>
            </nav>
          </div>
        </div>
      ) : null}
    </div>
  )
}
