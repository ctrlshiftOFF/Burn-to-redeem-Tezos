/**
 * Contextual guide — "what should I do next?"
 *
 * Pure function over a snapshot of the session. Powers GUIDE / NEXT.
 * `surface: 'typed'` keeps DOS keyboard voice; `surface: 'tap'` is for mobile
 * chips (no typing assumed).
 */

import type { BurnedDisplayPhase, BurnSelectionPhase } from '@/hooks/use-burn-redeem-state'

export type GuideSurface = 'typed' | 'tap'

export interface GuideState {
  systemPowered: boolean
  isConnected: boolean
  isConnecting: boolean
  isCampaignMode: boolean
  selectedBurnCount: number
  burnSelectionPhase: BurnSelectionPhase
  burnedDisplayPhase: BurnedDisplayPhase
  redeemCount: number
  maxRedeemable: number
  effectiveBurnTokensCount: number
  hasRewardAvailable: boolean
}

/** Return a single line telling the user their next step. */
export function getNextStepHint(s: GuideState, surface: GuideSurface = 'typed'): string {
  const tap = surface === 'tap'

  if (!s.systemPowered) {
    return tap
      ? 'NEXT: Tap OFF in the top-right to power on.'
      : 'NEXT: Power on with the switch below.'
  }

  if (!s.isCampaignMode) {
    if (!s.isConnected) {
      if (s.isConnecting) return 'NEXT: Approve the connection request in your wallet.'
      return tap
        ? 'NEXT: Tap Connect wallet to link your wallet.'
        : 'NEXT: Type CONNECT to link your wallet.'
    }
    return tap
      ? 'NEXT: Tap DEPLOY to start a campaign, or INDEX to browse.'
      : 'NEXT: Type DEPLOY to start a campaign or INDEX to browse campaigns.'
  }

  if (!s.isConnected) {
    if (s.isConnecting) return 'NEXT: Approve the connection request in your wallet.'
    return tap
      ? 'NEXT: Tap Connect wallet to link your wallet.'
      : 'NEXT: Type CONNECT to link your wallet.'
  }

  if (!s.hasRewardAvailable) return 'NEXT: Rewards are gone — nothing to redeem here.'

  if (s.maxRedeemable >= 1) {
    if (s.redeemCount > 1) return `NEXT: Tap REDEEM to claim ${s.redeemCount} rewards.`
    if (s.maxRedeemable > 1) {
      return tap
        ? 'NEXT: Tap REDEEM, or open BATCH to claim more than one.'
        : 'NEXT: Tap REDEEM, or tap BATCH then type a number here (e.g. batch 3) for multiple.'
    }
    return tap
      ? 'NEXT: Open the Redeem step and tap REDEEM to claim your reward.'
      : 'NEXT: Tap REDEEM on the right panel to claim your reward.'
  }

  if (s.effectiveBurnTokensCount === 0) {
    return 'NEXT: No eligible tokens in this wallet for this campaign.'
  }
  if (s.selectedBurnCount === 0) {
    return tap
      ? 'NEXT: On the Burn step, select tokens to earn credits.'
      : 'NEXT: Select tokens on the burn panel to earn credits.'
  }
  if (s.burnSelectionPhase === 'select') {
    return tap
      ? 'NEXT: Tap CONTINUE to review your selection.'
      : 'NEXT: Tap CONTINUE on the burn panel to review your selection.'
  }
  return tap
    ? 'NEXT: Tap BURN and sign in your wallet.'
    : 'NEXT: Tap the red BURN button and sign in your wallet.'
}
