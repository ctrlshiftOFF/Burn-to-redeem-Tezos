'use client'

import Link from 'next/link'
import { getNetworkLabel, SITE_LINKS } from '@/lib/site-links'
import {
  LCD_CHROME_FOOTER,
  LCD_CHROME_HEADER,
  LCD_CHROME_LINK,
  LCD_CHROME_MUTED,
  LCD_CHROME_NETWORK,
} from '@/lib/lcd-chrome'

interface AppChromeProps {
  children: React.ReactNode
  /** Terminal pages: middle area fills remaining viewport height without scroll. */
  fillViewport?: boolean
}

export function AppChrome({ children, fillViewport = false }: AppChromeProps) {
  const networkLabel = getNetworkLabel(process.env.NEXT_PUBLIC_TEZOS_RPC_URL)

  return (
    <div
      className={`flex flex-col bg-[#03622c] ${
        fillViewport ? 'h-screen overflow-hidden' : 'min-h-screen'
      }`}
    >
      <header className={LCD_CHROME_HEADER}>
        <h1 className="text-center font-mono text-sm font-bold uppercase tracking-[0.22em] text-[#65ff63] sm:text-base">
          Burn to Redeem
        </h1>
      </header>

      <div
        className={
          fillViewport
            ? 'relative min-h-0 flex-1 overflow-hidden'
            : 'min-h-0 flex-1'
        }
      >
        {children}
      </div>

      <footer className={LCD_CHROME_FOOTER}>
        <nav
          className="flex flex-col items-center gap-1 font-mono text-[10px] sm:text-[11px]"
          aria-label="Site"
        >
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <span className={LCD_CHROME_NETWORK}>{networkLabel}</span>
            <span aria-hidden className="text-[#65ff63]/30">
              ·
            </span>
            <Link href="/campaigns" className={LCD_CHROME_LINK}>
              Campaigns
            </Link>
            <span aria-hidden className="text-[#65ff63]/30">
              ·
            </span>
            <a
              href={SITE_LINKS.github}
              target="_blank"
              rel="noopener noreferrer"
              className={LCD_CHROME_LINK}
            >
              GitHub
            </a>
          </div>
          <a
            href={SITE_LINKS.x}
            target="_blank"
            rel="noopener noreferrer"
            className={`${LCD_CHROME_MUTED} text-[10px] transition-colors hover:text-[#65ff63]/90`}
          >
            created by @ctrlshiftoff
          </a>
        </nav>
      </footer>
    </div>
  )
}
