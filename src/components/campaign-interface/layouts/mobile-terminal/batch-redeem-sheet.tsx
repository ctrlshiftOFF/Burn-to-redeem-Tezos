"use client"

import {
  validateBatchValue,
  type TerminalSession,
} from '../lcd-terminal/terminal-commands'
import type { CampaignProps } from '@/lib/burn-redeem-types'
import type { useBurnRedeemState } from '@/hooks/use-burn-redeem-state'

type BurnRedeemState = ReturnType<typeof useBurnRedeemState>

interface BatchRedeemSheetProps {
  open: boolean
  state: BurnRedeemState
  campaign: CampaignProps | null
  onClose: () => void
}

function buildSession(state: BurnRedeemState, campaign: CampaignProps | null): TerminalSession {
  return {
    isCampaignMode: state.isCampaignMode,
    campaign,
    isConnected: state.isConnected,
    isConnecting: state.isConnecting,
    userAddress: state.userAddress,
    redeemCredits: campaign?.redeemCredits ?? 0,
    creditsPerRedeem: state.creditsPerRedeem,
    maxRedeemable: state.maxRedeemable,
    redeemsRemaining: state.redeemsRemaining,
    redeemStatus: state.redeemStatus,
    redeemCount: state.redeemCount,
    effectiveRedeemTokensCount: state.effectiveRedeemTokens.length,
    effectiveBurnTokensCount: state.effectiveBurnTokens.length,
    hasRewardAvailable: state.hasRewardAvailable,
    canRedeem: state.canRedeem,
    burnedDisplayPhase: state.burnedDisplayPhase,
    selectedBurnCount: state.selectedBurnTokens.length,
    burnSelectionPhase: state.burnSelectionPhase,
  }
}

export function BatchRedeemSheet({ open, state, campaign, onClose }: BatchRedeemSheetProps) {
  if (!open) return null

  const session = buildSession(state, campaign)
  const max = Math.max(1, state.maxRedeemable)

  function applyCount(next: number) {
    const result = validateBatchValue(next, session)
    result.lines.forEach((line) => state.addToDisplay(line))
    if (result.ok && result.count != null) {
      state.setRedeemCount(result.count)
      onClose()
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div
        className="w-full max-w-md rounded-xl border border-zinc-600 bg-zinc-900 p-4 shadow-2xl"
        role="dialog"
        aria-labelledby="batch-sheet-title"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="batch-sheet-title" className="font-mono text-sm uppercase tracking-widest text-[#65ff63]">
            Batch redeem
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="font-mono text-xs uppercase text-zinc-400 hover:text-white"
          >
            Close
          </button>
        </div>

        <p className="mb-4 font-mono text-xs text-[#65ff63]/80">
          How many rewards to redeem in one transaction? (max {max})
        </p>

        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => applyCount(Math.max(1, state.redeemCount - 1))}
            disabled={state.redeemCount <= 1}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#65ff63] font-mono text-lg text-[#65ff63] disabled:opacity-40"
            aria-label="Decrease batch size"
          >
            −
          </button>
          <span className="min-w-[3ch] text-center font-mono text-2xl tabular-nums text-[#65ff63]">
            {state.redeemCount}
          </span>
          <button
            type="button"
            onClick={() => applyCount(Math.min(max, state.redeemCount + 1))}
            disabled={state.redeemCount >= max}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#65ff63] font-mono text-lg text-[#65ff63] disabled:opacity-40"
            aria-label="Increase batch size"
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={() => applyCount(state.redeemCount)}
          className="mt-5 w-full min-h-11 rounded-lg bg-[#1a5f1a] font-mono text-sm uppercase tracking-widest text-[#65ff63] hover:bg-[#227022]"
        >
          Apply
        </button>
      </div>
    </div>
  )
}
