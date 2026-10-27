'use client'

import {
  LCD_CHROME_MOBILE_SIDE_BTN,
  LCD_CHROME_MOBILE_SIDE_RIGHT,
} from '@/lib/lcd-chrome'
import { playPowerClick, unlockTerminalAudio } from '@/lib/terminal-audio/engine'

interface MobilePowerPillProps {
  systemPowered: boolean
  onToggle: () => void
}

/**
 * Mobile-only chrome power control — right of HUD (menu is left).
 * Fixed-size box; OFF in red, ON in green. Tap toggles power.
 */
export function MobilePowerPill({ systemPowered, onToggle }: MobilePowerPillProps) {
  return (
    <button
      type="button"
      onClick={() => {
        unlockTerminalAudio()
        playPowerClick()
        onToggle()
      }}
      aria-label={systemPowered ? 'Power off' : 'Power on'}
      aria-pressed={systemPowered}
      className={`fixed ${LCD_CHROME_MOBILE_SIDE_BTN} ${LCD_CHROME_MOBILE_SIDE_RIGHT} font-mono text-[10px] uppercase tracking-[0.2em] ${
        systemPowered
          ? 'border-[#39ff14]/50 text-[#39ff14]'
          : 'border-red-500/80 text-red-400 hover:border-red-400 hover:text-red-300'
      }`}
    >
      {systemPowered ? 'On' : 'Off'}
    </button>
  )
}
