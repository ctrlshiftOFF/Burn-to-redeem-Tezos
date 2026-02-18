"use client"

import React from 'react'
import { useBurnRedeemState } from '@/hooks/use-burn-redeem-state'
import { LcdTerminalLayout } from './layouts'
import type { CampaignProps } from '@/lib/burn-redeem-types'

export default function CampaignInterface({ campaign }: { campaign?: CampaignProps }) {
  const state = useBurnRedeemState(campaign ?? null)
  return <LcdTerminalLayout campaign={campaign ?? null} state={state} />
}
