'use client'

import { getObjktApiDocsUrl, SITE_LINKS } from '@/lib/site-links'
import { ChromeBar } from '@/components/layout/chrome-bar'
import {
  LCD_CHROME_BRACKET,
  LCD_CHROME_HUD_HEADER,
  LCD_CHROME_HUD_LOGO,
  LCD_CHROME_HUD_LOGO_SLOT,
  LCD_CHROME_HUD_LOGO_SPACER,
  LCD_CHROME_HEADER_SIDE,
  LCD_CHROME_LINK,
  formatHudAbbr,
} from '@/lib/lcd-chrome'

interface AppChromeProps {
  children: React.ReactNode
  /** Terminal pages: middle area fills remaining viewport height without scroll. */
  fillViewport?: boolean
  /** HUD footer links — home page only. */
  showFooter?: boolean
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

export function AppChrome({
  children,
  fillViewport = false,
  showFooter = false,
}: AppChromeProps) {
  const objktApiDocsUrl = getObjktApiDocsUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL)

  return (
    <div
      className={`relative bg-black ${
        fillViewport ? 'h-screen overflow-hidden' : 'min-h-screen'
      }`}
    >
      <div
        className={
          fillViewport
            ? 'relative flex h-full w-full flex-col overflow-hidden'
            : 'relative min-h-screen w-full px-4 pb-6 pt-12'
        }
      >
        {showFooter ? (
          <>
            <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
            <ChromeBar
              position="bottom"
              className="pointer-events-auto relative z-50 shrink-0"
              innerClassName="flex flex-wrap items-center justify-end gap-x-5 gap-y-1 text-[10px] uppercase tracking-[0.2em] sm:text-xs sm:tracking-[0.24em]"
            >
              <a
                href={SITE_LINKS.github}
                target="_blank"
                rel="noopener noreferrer"
                className={LCD_CHROME_LINK}
              >
                GitHub
              </a>
              <a
                href={objktApiDocsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={LCD_CHROME_LINK}
              >
                Collection index · Objkt API
              </a>
              <a
                href={SITE_LINKS.x}
                target="_blank"
                rel="noopener noreferrer"
                className={LCD_CHROME_LINK}
              >
                created by @ctrlshiftoff
              </a>
            </ChromeBar>
          </>
        ) : (
          children
        )}
      </div>

      <div className="pointer-events-none fixed inset-0 z-40">
        <CornerBrackets />

        <header className="pointer-events-auto absolute left-1/2 top-4 z-50 -translate-x-1/2 sm:top-5">
          <div className={LCD_CHROME_HUD_HEADER}>
            <span className={`${LCD_CHROME_HEADER_SIDE} text-right`} aria-hidden>
              {formatHudAbbr('BRN')}
            </span>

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

            <span className={`${LCD_CHROME_HEADER_SIDE} text-left`} aria-hidden>
              {formatHudAbbr('RDM')}
            </span>

            <h1 className="sr-only">Burn to Redeem</h1>
          </div>
        </header>
      </div>
    </div>
  )
}
