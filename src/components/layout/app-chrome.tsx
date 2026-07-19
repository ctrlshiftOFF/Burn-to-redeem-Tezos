'use client'

import { getObjktApiDocsUrl, SITE_LINKS } from '@/lib/site-links'
import { useLayoutVariant } from '@/hooks/use-layout-variant'
import { MobileChromeMenu } from '@/components/layout/mobile-chrome-menu'
import {
  LCD_CHROME_BRACKET,
  LCD_CHROME_FOOTER_STACK,
  LCD_CHROME_FOOTER_POSITION,
  LCD_CHROME_HUD_HEADER,
  LCD_CHROME_HUD_TITLE,
  LCD_CHROME_HUD_LOGO,
  LCD_CHROME_HUD_LOGO_SLOT,
  LCD_CHROME_HUD_LOGO_SPACER,
  LCD_CHROME_HEADER_SIDE,
  LCD_CHROME_HEADER_TEXT,
  LCD_CHROME_LINK,
  formatHudAbbr,
} from '@/lib/lcd-chrome'

interface AppChromeProps {
  children: React.ReactNode
  /** Terminal pages: middle area fills remaining viewport height without scroll. */
  fillViewport?: boolean
  /** HUD footer links — home and live campaign pages. */
  showFooter?: boolean
  /**
   * Corner L-brackets around the viewport.
   * Off on burn/home/preview terminals (clashes with preview banner / machine UI).
   */
  showBrackets?: boolean
  /**
   * Campaign name at chrome height, left-aligned with the terminal panels —
   * live `/burn/[id]` (desktop only; mobile shows the name in the shell).
   */
  chromeTitle?: string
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
  showBrackets = true,
  chromeTitle,
}: AppChromeProps) {
  const objktApiDocsUrl = getObjktApiDocsUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL)
  const layoutVariant = useLayoutVariant()
  const title = chromeTitle?.trim() || ''
  // Wait until breakpoint is known — avoid flashing desktop title on phone.
  const showChromeTitle = Boolean(title) && layoutVariant === 'desktop'
  // Footer stays desktop-only; mobile uses the top-right chrome menu instead.
  const showDesktopFooter = showFooter && layoutVariant === 'desktop'
  const showMobileMenu = showFooter && layoutVariant === 'mobile'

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
            : `relative min-h-screen w-full px-4 pt-12 ${showFooter ? 'pb-14' : 'pb-6'}`
        }
      >
        {children}
      </div>

      <div className="pointer-events-none fixed inset-0 z-40">
        {showBrackets ? <CornerBrackets /> : null}

        {showChromeTitle ? (
          <div className="pointer-events-auto absolute top-4 z-50 max-w-[min(18rem,calc(50%-9rem))] left-[max(0.75rem,calc(50%-86vh))] sm:top-5">
            <div className={LCD_CHROME_HUD_TITLE}>
              <h1
                className={`${LCD_CHROME_HEADER_TEXT} min-w-0 truncate text-zinc-400`}
                title={title}
              >
                {title}
              </h1>
            </div>
          </div>
        ) : null}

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

            {!showChromeTitle ? (
              <h1 className="sr-only">{title || 'Burn to Redeem'}</h1>
            ) : null}
          </div>
        </header>

        {showDesktopFooter ? (
          <footer className={LCD_CHROME_FOOTER_POSITION}>
            <div className={LCD_CHROME_FOOTER_STACK}>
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
                className={`${LCD_CHROME_LINK} mt-0.5`}
              >
                created by @ctrlshiftoff
              </a>
            </div>
          </footer>
        ) : null}

        {showMobileMenu ? <MobileChromeMenu /> : null}
      </div>
    </div>
  )
}
