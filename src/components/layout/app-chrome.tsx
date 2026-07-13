'use client'

import Link from 'next/link'
import { getNetworkLabel, SITE_LINKS } from '@/lib/site-links'
import {
  LCD_CHROME_BRACKET,
  LCD_CHROME_HUD_HEADER,
  LCD_CHROME_HUD_LOGO,
  LCD_CHROME_HUD_LOGO_SLOT,
  LCD_CHROME_HUD_LOGO_SPACER,
  LCD_CHROME_HEADER_SIDE,
  LCD_CHROME_FOOTER_TEXT,
  LCD_CHROME_LINK,
} from '@/lib/lcd-chrome'

interface AppChromeProps {
  children: React.ReactNode
  /** Terminal pages: middle area fills remaining viewport height without scroll. */
  fillViewport?: boolean
}

function CornerBrackets() {
  return (
    <>
      <span
        aria-hidden
        className={`${LCD_CHROME_BRACKET} left-3 top-3 border-l border-t sm:left-4 sm:top-4`}
      />
      <span
        aria-hidden
        className={`${LCD_CHROME_BRACKET} right-3 top-3 border-r border-t sm:right-4 sm:top-4`}
      />
      <span
        aria-hidden
        className={`${LCD_CHROME_BRACKET} bottom-3 left-3 border-b border-l sm:bottom-4 sm:left-4`}
      />
      <span
        aria-hidden
        className={`${LCD_CHROME_BRACKET} right-3 bottom-3 border-b border-r sm:right-4 sm:bottom-4`}
      />
    </>
  )
}

export function AppChrome({ children, fillViewport = false }: AppChromeProps) {
  const networkLabel = getNetworkLabel(process.env.NEXT_PUBLIC_TEZOS_RPC_URL)

  return (
    <div
      className={`relative bg-black ${
        fillViewport ? 'h-screen overflow-hidden' : 'min-h-screen'
      }`}
    >
      <div
        className={
          fillViewport
            ? 'relative h-full w-full overflow-hidden'
            : 'relative min-h-screen w-full px-4 pb-14 pt-12'
        }
      >
        {children}
      </div>

      <div className="pointer-events-none fixed inset-0 z-40">
        <CornerBrackets />

        <header className="pointer-events-auto absolute left-1/2 top-4 -translate-x-1/2 sm:top-5">
          <div className={LCD_CHROME_HUD_HEADER}>
            <h1 className={`${LCD_CHROME_HEADER_SIDE} text-right`}>
              <span aria-hidden>BRN 2 RDM</span>

              <span className="sr-only">Burn to Redeem</span>
            </h1>

            <span className={LCD_CHROME_HUD_LOGO_SLOT} aria-hidden>
              <span className={LCD_CHROME_HUD_LOGO_SPACER} />
              <img
                src="/tezos-logo.svg"
                alt=""
                width={38}
                height={38}
                className={LCD_CHROME_HUD_LOGO}
              />
            </span>

            <p className={`${LCD_CHROME_HEADER_SIDE} text-left`}>{networkLabel}</p>
          </div>
        </header>

        <footer className="pointer-events-auto absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3 sm:bottom-5 sm:left-5 sm:right-5">
          <nav className={LCD_CHROME_FOOTER_TEXT} aria-label="Site">
            <Link href="/campaigns" className={LCD_CHROME_LINK}>
              Campaigns
            </Link>
          </nav>

          <div className={`flex flex-col items-end gap-0.5 ${LCD_CHROME_FOOTER_TEXT}`}>
            <a
              href={SITE_LINKS.github}
              target="_blank"
              rel="noopener noreferrer"
              className={LCD_CHROME_LINK}
            >
              GitHub
            </a>
            <a
              href={SITE_LINKS.x}
              target="_blank"
              rel="noopener noreferrer"
              className={LCD_CHROME_LINK}
            >
              created by @ctrlshiftoff
            </a>
          </div>
        </footer>
      </div>
    </div>
  )
}
