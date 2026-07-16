"use client"

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { LCD_BUTTON_SECONDARY, LCD_CHROME_HEADER_TEXT } from '@/lib/lcd-chrome'

export function CampaignPreviewBanner() {
  const router = useRouter()

  return (
    <div className="relative z-30 flex shrink-0 items-center justify-between gap-3 border-b border-amber-500/40 bg-amber-950/90 px-4 py-2 font-mono text-xs text-amber-200 backdrop-blur-sm">
      <div className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
        <span className={`${LCD_CHROME_HEADER_TEXT} shrink-0 text-amber-400`}>
          PREVIEW
        </span>
        <span className="truncate text-amber-100/90">
          Not on-chain yet — burn and redeem are disabled until you create the campaign.
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={() => router.back()}
          className={`${LCD_BUTTON_SECONDARY} py-1.5 text-xs`}
        >
          Back
        </button>
        <Link
          href="/create/wizard"
          className={`${LCD_BUTTON_SECONDARY} py-1.5 text-xs`}
        >
          Wizard
        </Link>
      </div>
    </div>
  )
}
