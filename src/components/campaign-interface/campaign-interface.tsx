"use client"

import React from 'react'
import { useBurnRedeemState } from '@/hooks/use-burn-redeem-state'
import { useLayoutVariant } from '@/hooks/use-layout-variant'
import { LcdTerminalLayout, MobileTerminalLayout } from './layouts'
import type { CampaignProps } from '@/lib/burn-redeem-types'

export default function CampaignInterface({ campaign }: { campaign?: CampaignProps }) {
  const state = useBurnRedeemState(campaign ?? null)
  const variant = useLayoutVariant()

  if (variant === 'mobile') {
    return <MobileTerminalLayout campaign={campaign ?? null} state={state} />
  }

  return <LcdTerminalLayout campaign={campaign ?? null} state={state} />
}
