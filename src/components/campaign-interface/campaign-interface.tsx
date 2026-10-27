"use client"

import React from 'react'
import { useBurnRedeemState } from '@/hooks/use-burn-redeem-state'
import { useLayoutVariant } from '@/hooks/use-layout-variant'
import { useTerminalAudio } from '@/hooks/use-terminal-audio'
import { LcdTerminalLayout, MobileTerminalLayout } from './layouts'
import type { CampaignProps } from '@/lib/burn-redeem-types'

/** Neutral shell while viewport breakpoint resolves (SSR + first client frame). */
function LayoutBootstrap() {
  return (
    <div
      className="flex h-full min-h-[50vh] w-full items-center justify-center bg-black"
      aria-busy="true"
      aria-label="Loading interface"
    >
      <span className="font-mono text-xs uppercase tracking-widest text-[#65ff63]/40">
        …
      </span>
    </div>
  )
}

export default function CampaignInterface({ campaign }: { campaign?: CampaignProps }) {
  const state = useBurnRedeemState(campaign ?? null)
  useTerminalAudio(state)
  const variant = useLayoutVariant()

  if (variant === null) {
    return <LayoutBootstrap />
  }

  if (variant === 'mobile') {
    return <MobileTerminalLayout campaign={campaign ?? null} state={state} />
  }

  return <LcdTerminalLayout campaign={campaign ?? null} state={state} />
}
