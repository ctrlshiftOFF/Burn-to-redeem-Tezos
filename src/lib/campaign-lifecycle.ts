/**
 * Unified campaign lifecycle status derived from on-chain campaign fields.
 */

import type { CampaignData } from '@/lib/factory'
import { DEFAULT_GRACE_PERIOD_SECONDS } from '@/lib/factory'

/** Default grace window; on-chain value is storage `grace_period` (see getGracePeriod). */
export const GRACE_PERIOD_SECONDS = DEFAULT_GRACE_PERIOD_SECONDS

export type CampaignLifecycleStatus =
  | 'scheduled'
  | 'live'
  | 'depleted'
  | 'grace'
  | 'closed'

type LifecycleInput = Pick<
  CampaignData,
  'start_time' | 'end_time' | 'ended_at' | 'reward_balance' | 'reward_amount'
>

export function getCampaignLifecycleStatus(
  data: LifecycleInput,
  now: Date = new Date(),
): CampaignLifecycleStatus {
  if (data.ended_at) return 'closed'

  const nowMs = now.getTime()

  if (data.start_time) {
    const startMs = new Date(data.start_time).getTime()
    if (!Number.isNaN(startMs) && nowMs < startMs) return 'scheduled'
  }

  if (data.reward_balance < data.reward_amount) return 'depleted'

  if (data.end_time) {
    const endMs = new Date(data.end_time).getTime()
    if (!Number.isNaN(endMs) && nowMs >= endMs) return 'grace'
  }

  return 'live'
}

export function campaignLifecycleLabel(status: CampaignLifecycleStatus): string {
  const labels: Record<CampaignLifecycleStatus, string> = {
    scheduled: 'Scheduled',
    live: 'Live',
    depleted: 'Depleted',
    grace: 'Grace',
    closed: 'Closed',
  }
  return labels[status]
}

/** True when burns/redeems are allowed on-chain (campaign window open and stock available). */
export function canRedeemInCampaign(data: LifecycleInput, now?: Date): boolean {
  return getCampaignLifecycleStatus(data, now) === 'live'
}

export function isCampaignClosed(data: LifecycleInput, now?: Date): boolean {
  return getCampaignLifecycleStatus(data, now) === 'closed'
}
