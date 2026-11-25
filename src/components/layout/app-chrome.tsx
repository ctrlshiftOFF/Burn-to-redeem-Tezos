'use client'

import Link from 'next/link'
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react'
import { getObjktApiDocsUrl, SITE_LINKS } from '@/lib/site-links'
import { useLayoutVariant } from '@/hooks/use-layout-variant'
import { MobileChromeMenu } from '@/components/layout/mobile-chrome-menu'
import {
  LCD_CHROME_BRACKET,
  LCD_CHROME_BRACKET_FLANK_LEFT,
  LCD_CHROME_BRACKET_FLANK_MAX,
  LCD_CHROME_BRACKET_FLANK_RIGHT,
  LCD_CHROME_BRACKET_FLANK_TOP,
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
   * Page title at chrome height, in its own capsule beside the brand badge.
   * `panels`: left edge of the LCD row (live `/burn/[id]`, desktop only).
   * `brackets`: inner corner of the left viewport L (wizard). Shown on mobile too.
   */
  chromeTitle?: string
  chromeTitleAlign?: 'panels' | 'brackets'
  /** Wallet control at the inner corner of the right viewport L. Own capsule, outside the brand badge. */
  chromeTrailing?: ReactNode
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
  chromeTitleAlign = 'panels',
  chromeTrailing,
}: AppChromeProps) {
  const objktApiDocsUrl = getObjktApiDocsUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL)
  const layoutVariant = useLayoutVariant()
  const title = chromeTitle?.trim() || ''
  const titleAtBrackets = chromeTitleAlign === 'brackets'
  const flanked = titleAtBrackets || Boolean(chromeTrailing)
  // Panel titles wait for the desktop breakpoint — avoid flashing on phone.
  // Bracket titles use CSS insets, so they can render before the variant resolves.
  const showChromeTitle = Boolean(title) && (titleAtBrackets || layoutVariant === 'desktop')
  const titlePosition = titleAtBrackets
    ? `${LCD_CHROME_BRACKET_FLANK_LEFT} ${LCD_CHROME_BRACKET_FLANK_TOP}`
    : 'top-4 left-[max(0.75rem,calc(50%-86vh))] sm:top-5'
  // Footer stays desktop-only; mobile uses the top-right chrome menu instead.
  const showDesktopFooter = showFooter && layoutVariant === 'desktop'
  const showMobileMenu = showFooter && layoutVariant === 'mobile'
  const wizardMobileBar = titleAtBrackets && Boolean(chromeTrailing)
  const trailingForMenu = isValidElement(chromeTrailing)
    ? cloneElement(chromeTrailing as ReactElement)
    : chromeTrailing

  return (
    <div
      className={`relative bg-black ${
        fillViewport ? 'h-screen overflow-hidden' : 'min-h-screen'
      }`}
    >
      <div
        className={
          fillViewport
            ? 'relative flex h-full w-full min-w-0 flex-col overflow-hidden'
            : `relative min-h-screen w-full min-w-0 overflow-x-hidden px-4 pt-12 ${showFooter ? 'pb-14' : 'pb-6'}`
        }
      >
        {wizardMobileBar ? (
          <div className="relative z-30 shrink-0 px-9 pt-9 sm:px-11 sm:pt-11 xl:hidden">
            <div className="relative flex min-h-11 items-center justify-center">
              <div className="absolute left-0 top-1/2 -translate-y-1/2">
                <MobileChromeMenu placement="inline" leading={trailingForMenu} />
              </div>
              <Link
                href="/"
                aria-label="Home"
                className="max-w-[calc(100%-3.5rem)] outline-none focus-visible:ring-2 focus-visible:ring-[#65ff63]/70"
              >
                <div className="inline-flex max-w-full items-center gap-2 border border-[#65ff63]/20 bg-black/50 px-2 py-1 backdrop-blur-sm">
                  <span className={`${LCD_CHROME_HEADER_TEXT} truncate text-zinc-400`}>{formatHudAbbr('BRN')}</span>
                  <img src="/tezos-logo.svg" alt="" width={28} height={28} className="h-7 w-7 shrink-0" />
                  <span className={`${LCD_CHROME_HEADER_TEXT} truncate text-zinc-400`}>{formatHudAbbr('RDM')}</span>
                </div>
              </Link>
            </div>
            <p className={`${LCD_CHROME_HEADER_TEXT} mt-2 text-center text-zinc-400`}>
              {title || 'Deploy'}
            </p>
          </div>
        ) : null}
        <div className={fillViewport ? 'min-h-0 min-w-0 flex-1 overflow-hidden' : undefined}>
          {children}
        </div>
      </div>

      <div className="pointer-events-none fixed inset-0 z-40">
        {showBrackets ? <CornerBrackets /> : null}

        {showChromeTitle ? (
          <div className={`pointer-events-none absolute z-50 ${wizardMobileBar ? 'hidden xl:block' : ''} ${LCD_CHROME_BRACKET_FLANK_MAX} ${titlePosition}`}>
            <div className={LCD_CHROME_HUD_TITLE}>
              <h1
                className={`${LCD_CHROME_HEADER_TEXT} min-w-0 truncate text-zinc-400`}
                title={title}
              >
                {title}
              </h1>
            </div>
          </div>
        ) : (
          <h1 className="sr-only">{title || 'Burn to Redeem'}</h1>
        )}

        <header className={`pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 ${wizardMobileBar ? 'hidden xl:block' : ''} ${flanked ? LCD_CHROME_BRACKET_FLANK_TOP : 'top-4 sm:top-5'}`}>
          <Link
            href="/"
            aria-label="Home"
            className="group pointer-events-auto block outline-none focus-visible:ring-2 focus-visible:ring-[#65ff63]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
          >
            <div className={`${LCD_CHROME_HUD_HEADER} transition-colors group-hover:border-[#65ff63]/50`}>
              <span className={`${LCD_CHROME_HEADER_SIDE} text-right ${flanked ? 'max-sm:hidden' : ''}`} aria-hidden>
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

              <span className={`${LCD_CHROME_HEADER_SIDE} text-left ${flanked ? 'max-sm:hidden' : ''}`} aria-hidden>
                {formatHudAbbr('RDM')}
              </span>
            </div>
          </Link>
        </header>

        {chromeTrailing ? (
          <div
            className={`pointer-events-none absolute z-50 justify-end ${wizardMobileBar ? 'hidden xl:flex' : 'flex'} ${LCD_CHROME_BRACKET_FLANK_RIGHT} ${LCD_CHROME_BRACKET_FLANK_TOP} ${LCD_CHROME_BRACKET_FLANK_MAX}`}
          >
            {chromeTrailing}
          </div>
        ) : null}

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
