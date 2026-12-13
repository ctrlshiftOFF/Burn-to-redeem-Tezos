/**
 * Unified campaign lifecycle status derived from on-chain campaign fields.
 *
 * Two different windows share the storage grace period:
 * - Creator `withdraw` sets `ended_at`. Holders may still redeem until
 *   `ended_at + grace_period` while credits and reward stock remain (`creator-grace`).
 * - Natural `end_time` stops redeem immediately (AR-4). Grace is only time for the
 *   creator to withdraw (`ended-grace`).
 */

import type { CampaignData } from '@/lib/factory'
import { DEFAULT_GRACE_PERIOD_SECONDS } from '@/lib/factory'

/** Default grace window; on-chain value is storage `grace_period` (see getGracePeriod). */
export const GRACE_PERIOD_SECONDS = DEFAULT_GRACE_PERIOD_SECONDS

export type CampaignLifecycleStatus =
  | 'scheduled'
  | 'live'
  | 'depleted'
  | 'creator-grace'
  | 'ended-grace'
  | 'closed'

type LifecycleInput = Pick<
  CampaignData,
  | 'start_time'
  | 'end_time'
  | 'ended_at'
  | 'reward_balance'
  | 'reward_amount'
  | 'credits_outstanding'
>

export function getCampaignLifecycleStatus(
  data: LifecycleInput,
  now: Date = new Date(),
  gracePeriodSeconds: number = GRACE_PERIOD_SECONDS,
): CampaignLifecycleStatus {
  const nowMs = now.getTime()

  if (data.ended_at) {
    const closeMs = new Date(data.ended_at).getTime()
    const graceMs = gracePeriodSeconds * 1000
    const withinGrace = !Number.isNaN(closeMs) && nowMs < closeMs + graceMs
    const hasStock = data.reward_balance >= data.reward_amount
    if (withinGrace && data.credits_outstanding > 0 && hasStock) return 'creator-grace'
    return 'closed'
  }

  if (data.start_time) {
    const startMs = new Date(data.start_time).getTime()
    if (!Number.isNaN(startMs) && nowMs < startMs) return 'scheduled'
  }

  if (data.reward_balance < data.reward_amount) return 'depleted'

  if (data.end_time) {
    const endMs = new Date(data.end_time).getTime()
    if (!Number.isNaN(endMs) && nowMs >= endMs) return 'ended-grace'
  }

  return 'live'
}

export function campaignLifecycleLabel(status: CampaignLifecycleStatus): string {
  const labels: Record<CampaignLifecycleStatus, string> = {
    scheduled: 'Scheduled',
    live: 'Live',
    depleted: 'Depleted',
    'creator-grace': 'Redeem window',
    'ended-grace': 'Ended — creator cleanup',
    closed: 'Closed',
  }
  return labels[status]
}

/** True when redeem is allowed on-chain (live, or creator close still inside grace). */
export function canRedeemInCampaign(
  data: LifecycleInput,
  now?: Date,
  gracePeriodSeconds?: number,
): boolean {
  const status = getCampaignLifecycleStatus(data, now, gracePeriodSeconds)
  return status === 'live' || status === 'creator-grace'
}

/** True when burn_batch is still accepted. Creator close and natural end both reject burns. */
export function canBurnInCampaign(
  data: LifecycleInput,
  now?: Date,
  gracePeriodSeconds?: number,
): boolean {
  return getCampaignLifecycleStatus(data, now, gracePeriodSeconds) === 'live'
}

export function isCampaignClosed(
  data: LifecycleInput,
  now?: Date,
  gracePeriodSeconds?: number,
): boolean {
  return getCampaignLifecycleStatus(data, now, gracePeriodSeconds) === 'closed'
}

/** Terminal line when burn must not reach the wallet. Null while the campaign is live. */
export function burnClosedMessage(
  data: LifecycleInput,
  now?: Date,
  gracePeriodSeconds?: number,
): string | null {
  const status = getCampaignLifecycleStatus(data, now, gracePeriodSeconds)
  if (status === 'live') return null
  if (status === 'creator-grace') {
    return 'ERROR: BURN CLOSED — REDEEM CREDITS BEFORE THE WINDOW ENDS'
  }
  if (status === 'ended-grace') return 'ERROR: CAMPAIGN ENDED — BURN IS CLOSED'
  if (status === 'scheduled') return 'ERROR: CAMPAIGN HAS NOT STARTED'
  if (status === 'depleted') return 'ERROR: NO REWARD AVAILABLE'
  return 'ERROR: CAMPAIGN CLOSED — BURN IS CLOSED'
}

/** Terminal line when redeem is off for a lifecycle reason. Null while redeem is open. */
export function redeemClosedMessage(
  data: LifecycleInput,
  now?: Date,
  gracePeriodSeconds?: number,
): string | null {
  const status = getCampaignLifecycleStatus(data, now, gracePeriodSeconds)
  if (status === 'live' || status === 'creator-grace') return null
  if (status === 'ended-grace') return 'ERROR: CAMPAIGN ENDED — REDEEM IS CLOSED'
  if (status === 'scheduled') return 'ERROR: CAMPAIGN HAS NOT STARTED'
  if (status === 'depleted') return 'ERROR: NO REWARD AVAILABLE'
  return 'ERROR: CAMPAIGN CLOSED'
}
