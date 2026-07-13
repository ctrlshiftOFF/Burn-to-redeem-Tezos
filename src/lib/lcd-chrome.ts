/** Shared LCD chrome surfaces — HUD overlay style (Option C). */

export const LCD_CHROME_BRACKET =
  'absolute h-5 w-5 border-[#65ff63]/25 sm:h-6 sm:w-6'

export const LCD_CHROME_HUD_BADGE =
  'inline-flex items-center gap-2 border border-[#65ff63]/20 bg-black/50 px-3 py-1 backdrop-blur-sm'

export const LCD_CHROME_HUD_HEADER =
  'inline-flex flex-nowrap items-center gap-3 border border-[#65ff63]/20 bg-black/50 px-4 py-1.5 backdrop-blur-sm sm:gap-4 sm:px-5'

export const LCD_CHROME_HEADER_TEXT =
  'font-mono text-[10px] font-normal uppercase tracking-[0.2em] sm:text-xs sm:tracking-[0.24em]'

export const LCD_CHROME_HEADER_LABEL = `${LCD_CHROME_HEADER_TEXT} shrink-0 whitespace-nowrap text-zinc-400`

export const LCD_CHROME_HEADER_SIDE = `${LCD_CHROME_HEADER_LABEL} min-w-[6rem] sm:min-w-[7rem]`

export const LCD_CHROME_HEADER_MUTED = `${LCD_CHROME_HEADER_TEXT} text-zinc-600`

export const LCD_CHROME_FOOTER_TEXT = 'font-mono text-xs sm:text-sm'

export const LCD_CHROME_LINK =
  'text-zinc-500 underline-offset-2 transition-colors hover:text-[#65ff63]/80 hover:underline'

export const LCD_CHROME_MUTED =
  'text-zinc-600 transition-colors hover:text-zinc-400'

export const LCD_CHROME_NETWORK = LCD_CHROME_HEADER_LABEL
