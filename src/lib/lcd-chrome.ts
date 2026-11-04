/** Shared LCD chrome surfaces — HUD overlay style (Option C). */

export const LCD_CHROME_BRACKET =
  'absolute h-5 w-5 border-[#65ff63]/25 sm:h-6 sm:w-6'

export const LCD_CHROME_HUD_BADGE =
  'inline-flex items-center gap-2 border border-[#65ff63]/20 bg-black/50 px-3 py-1 backdrop-blur-sm'

export const LCD_CHROME_HUD_HEADER =
  'inline-flex flex-nowrap items-center gap-4 overflow-visible border border-[#65ff63]/20 bg-black/50 px-4 py-1.5 backdrop-blur-sm sm:gap-5 sm:px-5'

/**
 * Mobile chrome side controls (menu left, power right) — fixed box so ON/OFF
 * text length does not resize the hit target. Aligns with HUD `top-4` / `sm:top-5`.
 */
export const LCD_CHROME_MOBILE_SIDE_BTN =
  'pointer-events-auto z-50 inline-flex h-11 w-12 shrink-0 items-center justify-center border bg-black/50 backdrop-blur-sm transition-colors'

export const LCD_CHROME_MOBILE_SIDE_TOP = 'top-4 sm:top-5'
export const LCD_CHROME_MOBILE_SIDE_LEFT = `left-3 sm:left-4 ${LCD_CHROME_MOBILE_SIDE_TOP}`
export const LCD_CHROME_MOBILE_SIDE_RIGHT = `right-3 sm:right-4 ${LCD_CHROME_MOBILE_SIDE_TOP}`

/**
 * Wizard HUD flanks — inner corner of the viewport L, same row as the brand badge.
 * Bracket origin is `left-3` / `sm:left-4`; the arm is `w-5` / `sm:w-6`.
 * 0.75rem + 1.25rem = 2rem; 1rem + 1.5rem = 2.5rem.
 * Top inset matches the side inset (`top-8` / `sm:top-10`), so the row clears the L the same way it clears the side arm.
 * Max width stops the flank before the centered badge (~16rem).
 */
export const LCD_CHROME_BRACKET_FLANK_TOP = 'top-8 sm:top-10'
export const LCD_CHROME_BRACKET_FLANK_LEFT = 'left-8 sm:left-10'
export const LCD_CHROME_BRACKET_FLANK_RIGHT = 'right-8 sm:right-10'
export const LCD_CHROME_BRACKET_FLANK_MAX =
  'max-w-[calc(50%-3.25rem)] sm:max-w-[min(18rem,calc(50%-9rem))]'

/**
 * Campaign-name capsule (live burn) — same surface/padding language as
 * `LCD_CHROME_HUD_HEADER`, separate element (not stacked into the brand row).
 * Positioned at chrome height, left-aligned with the OPERATOR panel
 * (`left: max(…, calc(50% - 86vh))` — three 52vh panels + two 8vh gaps).
 */
export const LCD_CHROME_HUD_TITLE =
  'inline-flex max-w-full items-center border border-[#65ff63]/20 bg-black/50 px-4 py-1.5 backdrop-blur-sm sm:px-5'

/** Width reserves horizontal space; 1px height keeps badge size driven by text only. */
export const LCD_CHROME_HUD_LOGO_SLOT = 'relative shrink-0 self-center'

export const LCD_CHROME_HUD_LOGO_SPACER = 'block h-px w-8 sm:w-9'

/** Absolute so logo size is independent of badge height; tweak size here only. */
export const LCD_CHROME_HUD_LOGO =
  'pointer-events-none absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_0_4px_rgba(101,255,99,0.4)] sm:h-9 sm:w-9'

export const LCD_CHROME_HEADER_TEXT =
  'font-mono text-[10px] font-normal uppercase tracking-[0.2em] sm:text-xs sm:tracking-[0.24em]'

/** Three-letter HUD labels (B · R · N / R · D · M) flanking the logo. */
export const LCD_CHROME_HEADER_ABBR = `${LCD_CHROME_HEADER_TEXT} shrink-0 whitespace-nowrap text-zinc-400 tracking-[0.15em] sm:tracking-[0.2em]`

export function formatHudAbbr(letters: string): string {
  return letters.split('').join(' · ')
}

export const LCD_CHROME_HEADER_LABEL = `${LCD_CHROME_HEADER_TEXT} shrink-0 whitespace-nowrap text-zinc-400`

export const LCD_CHROME_HEADER_SIDE = `${LCD_CHROME_HEADER_ABBR} relative z-10 min-w-[4.75rem] sm:min-w-[5.25rem]`

export const LCD_CHROME_HEADER_MUTED = `${LCD_CHROME_HEADER_TEXT} text-zinc-600`

/** Footer links use the same mono scale and tracking as the HUD header. */
export const LCD_CHROME_FOOTER_TEXT = LCD_CHROME_HEADER_TEXT

export const LCD_CHROME_FOOTER_STACK =
  'flex flex-col items-end gap-0.5 font-mono text-[10px] tracking-normal text-zinc-400 sm:text-[11px]'

/** Inset so stacked footer clears the bottom-right HUD bracket. */
export const LCD_CHROME_FOOTER_POSITION =
  'pointer-events-auto absolute bottom-[18px] right-[18px] sm:bottom-[22px] sm:right-[22px]'

/** Subpage bottom padding — keeps inset toolbars inside the corner bracket frame. */
export const LCD_CHROME_BOTTOM_INSET = 'pb-[18px] sm:pb-[22px]'

export const LCD_CHROME_LINK =
  'text-zinc-400 underline-offset-2 transition-colors hover:text-[#65ff63]/80 hover:underline'

export const LCD_CHROME_MUTED =
  'text-zinc-600 transition-colors hover:text-zinc-400'

export const LCD_CHROME_NETWORK = LCD_CHROME_HEADER_LABEL

/** Sharp LCD surfaces for admin / wizard / subpages. */
export const LCD_SURFACE_BORDER = 'border border-[#65ff63]/20'
export const LCD_SURFACE_GLASS = 'bg-black/50 backdrop-blur-sm'

export const LCD_BUTTON_PRIMARY =
  'border border-[#65ff63]/60 bg-black/40 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-[#65ff63] transition-colors hover:bg-[#65ff63]/10 disabled:opacity-50 disabled:cursor-not-allowed'

export const LCD_BUTTON_SECONDARY =
  'border border-[#65ff63]/20 bg-black/30 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-zinc-400 transition-colors hover:border-[#65ff63]/45 hover:text-[#65ff63] disabled:opacity-40 disabled:cursor-not-allowed'

/** Muted body copy on LCD subpages (wizard, campaigns). */
export const LCD_HINT_TEXT = 'text-xs text-zinc-400 sm:text-sm'

/** Inset panel for wizard review sections and similar summaries. */
export const LCD_SUMMARY_PANEL = `${LCD_SURFACE_BORDER} bg-black/40 p-4 flex flex-col gap-2`

/** Form controls on LCD subpages — matches admin inputs. */
export const LCD_INPUT =
  'w-full border border-[#65ff63]/20 bg-black/40 px-3 py-2 text-sm text-[#65ff63] font-mono placeholder:text-zinc-600 focus:outline-none focus:border-[#65ff63]/60 focus:ring-2 focus:ring-[#65ff63]/20 transition-colors'

export function shortenHudAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

/** Visible green scrollbar for LCD subpages (wizard, admin, etc.). */
export const LCD_SCROLLBAR = 'lcd-scrollbar'
