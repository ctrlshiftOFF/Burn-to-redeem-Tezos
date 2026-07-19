"use client"

import Link from 'next/link'
import { LCD_BUTTON_PRIMARY, LCD_CHROME_HEADER_TEXT } from '@/lib/lcd-chrome'

interface CampaignPreviewBannerProps {
  campaignName?: string
}

export function CampaignPreviewBanner({ campaignName }: CampaignPreviewBannerProps) {
  const title = campaignName?.trim() || 'Untitled campaign'

  return (
    <div className="relative z-30 flex shrink-0 items-center justify-between gap-3 border-b border-amber-500/40 bg-amber-950/90 px-4 py-2 font-mono text-xs text-amber-200 backdrop-blur-sm">
      <div className="flex min-w-0 flex-col gap-0.5 sm:gap-1">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <span className={`${LCD_CHROME_HEADER_TEXT} shrink-0 text-amber-400`}>
            PREVIEW
          </span>
          <span className="truncate font-medium text-amber-50" title={title}>
            {title}
          </span>
        </div>
        <span className="truncate text-amber-100/80">
          Not on-chain yet — burn and redeem stay disabled until you create.
        </span>
      </div>
      <Link
        href="/create/wizard"
        className={`${LCD_BUTTON_PRIMARY} shrink-0 py-1.5 text-xs`}
      >
        Ready to create
      </Link>
    </div>
  )
}
