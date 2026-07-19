'use client'

import { useEffect, useId, useState } from 'react'
import { getObjktApiDocsUrl, SITE_LINKS } from '@/lib/site-links'
import { LCD_CHROME_LINK } from '@/lib/lcd-chrome'

/**
 * Mobile-only chrome menu (top-right). Holds secondary links that live in the
 * desktop footer — never shown on desktop layouts.
 */
export function MobileChromeMenu() {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const objktApiDocsUrl = getObjktApiDocsUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL)

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <button
        type="button"
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="pointer-events-auto absolute right-3 top-4 z-50 inline-flex items-center justify-center border border-[#65ff63]/20 bg-black/50 px-3 py-1.5 text-[#65ff63]/80 backdrop-blur-sm transition-colors hover:border-[#65ff63]/40 hover:text-[#65ff63] sm:right-4 sm:top-5"
      >
        <span aria-hidden className="flex flex-col items-center gap-[5px]">
          <span className="block h-px w-3.5 bg-current" />
          <span className="block h-px w-3.5 bg-current" />
          <span className="block h-px w-3.5 bg-current" />
        </span>
      </button>

      {open ? (
        <div className="pointer-events-auto absolute inset-0 z-[55]">
          <button
            type="button"
            aria-label="Dismiss menu"
            className="absolute inset-0 bg-black/50"
            onClick={() => setOpen(false)}
          />
          <div
            id={panelId}
            role="dialog"
            aria-modal="true"
            aria-label="Site links"
            className="absolute right-3 top-[max(3.75rem,calc(env(safe-area-inset-top)+3rem))] w-[min(16rem,calc(100vw-1.5rem))] border border-[#65ff63]/25 bg-black/90 p-3 backdrop-blur-sm sm:right-4"
          >
            <nav className="flex flex-col gap-3 font-mono text-[11px] uppercase tracking-[0.15em]">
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
    </>
  )
}
