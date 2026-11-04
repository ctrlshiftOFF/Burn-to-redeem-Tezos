'use client'

import {
  LCD_BUTTON_PRIMARY,
  LCD_BUTTON_SECONDARY,
  LCD_CHROME_HEADER_TEXT,
  shortenHudAddress,
} from '@/lib/lcd-chrome'

interface ChromeWalletControlProps {
  isConnected: boolean
  isConnecting: boolean
  userAddress: string | null
  onConnect: () => void
  onDisconnect: () => void
}

const flankButton =
  'pointer-events-auto inline-flex min-h-11 shrink-0 items-center px-3 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-[#65ff63]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-black sm:h-[30px] sm:min-h-0 sm:py-0'

/**
 * Wizard HUD flank — address plus Connect / Disconnect.
 * Sits outside the brand badge; the button is the only bordered piece.
 */
export function ChromeWalletControl({
  isConnected,
  isConnecting,
  userAddress,
  onConnect,
  onDisconnect,
}: ChromeWalletControlProps) {
  if (isConnected && userAddress) {
    return (
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={`hidden min-w-0 truncate sm:inline ${LCD_CHROME_HEADER_TEXT} text-zinc-500`}
          title={userAddress}
        >
          {shortenHudAddress(userAddress)}
        </span>
        <button type="button" onClick={onDisconnect} className={`${LCD_BUTTON_SECONDARY} ${flankButton}`}>
          Disconnect
        </button>
      </div>
    )
  }

  return (
    <button
      type="button"
      disabled={isConnecting}
      onClick={onConnect}
      className={`${LCD_BUTTON_PRIMARY} ${flankButton} disabled:opacity-50`}
    >
      {isConnecting ? 'Connecting…' : 'Connect'}
    </button>
  )
}
