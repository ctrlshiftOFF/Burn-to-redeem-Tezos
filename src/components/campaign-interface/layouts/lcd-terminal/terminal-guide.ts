/**
 * Contextual guide — "what should I do next?" in DOS voice.
 *
 * Pure function over a snapshot of the session. Powers the `GUIDE` / `NEXT`
 * command so a first-time user can always find the next step by reading the
 * terminal alone, including the batch flow (which is the one action that
 * genuinely requires typing here).
 */

import type { BurnedDisplayPhase, BurnSelectionPhase } from '@/hooks/use-burn-redeem-state'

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

/** Return a single DOS-style line telling the user their next step. */
export function getNextStepHint(s: GuideState): string {
  if (!s.systemPowered) return 'NEXT: Power on with the switch below.'

  if (!s.isCampaignMode) {
    if (!s.isConnected) {
      return s.isConnecting
        ? 'NEXT: Approve the connection request in your wallet.'
        : 'NEXT: Type CONNECT to link your wallet.'
    }
    return 'NEXT: Type DEPLOY to start a campaign or INDEX to browse campaigns.'
  }

  const needsWallet = !s.isConnected
  if (needsWallet) {
    return s.isConnecting
      ? 'NEXT: Approve the connection request in your wallet.'
      : 'NEXT: Type CONNECT to link your wallet.'
  }

  if (!s.hasRewardAvailable) return 'NEXT: Rewards are gone — nothing to redeem here.'

  // Enough credits to redeem at least once -> point at the REDEEM button.
  if (s.maxRedeemable >= 1) {
    if (s.redeemCount > 1) return `NEXT: Tap REDEEM to claim ${s.redeemCount} rewards.`
    if (s.maxRedeemable > 1) {
      return 'NEXT: Tap REDEEM, or tap BATCH then type a number here (e.g. batch 3) for multiple.'
    }
    return 'NEXT: Tap REDEEM on the right panel to claim your reward.'
  }

  // Otherwise the user still needs to burn to earn credits.
  if (s.effectiveBurnTokensCount === 0) {
    return 'NEXT: No eligible tokens in this wallet for this campaign.'
  }
  if (s.selectedBurnCount === 0) {
    return 'NEXT: Select tokens on the burn panel to earn credits.'
  }
  if (s.burnSelectionPhase === 'select') {
    return 'NEXT: Tap CONTINUE on the burn panel to review your selection.'
  }
  return 'NEXT: Tap the red BURN button and sign in your wallet.'
}
