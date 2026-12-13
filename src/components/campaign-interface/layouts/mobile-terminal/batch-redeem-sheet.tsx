"use client"

import { useEffect, useState } from 'react'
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
    canBurn: state.canBurn,
    gracePeriodSeconds: state.gracePeriodSeconds,
    canRedeem: state.canRedeem,
    burnedDisplayPhase: state.burnedDisplayPhase,
    selectedBurnCount: state.selectedBurnTokens.length,
    burnSelectionPhase: state.burnSelectionPhase,
  }
}

export function BatchRedeemSheet({ open, state, campaign, onClose }: BatchRedeemSheetProps) {
  const max = Math.max(1, state.maxRedeemable)
  const [draft, setDraft] = useState(state.redeemCount)

  useEffect(() => {
    if (open) setDraft(state.redeemCount)
  }, [open, state.redeemCount])

  if (!open) return null

  const session = buildSession(state, campaign)

  function bump(delta: number) {
    setDraft((n) => Math.min(max, Math.max(1, n + delta)))
  }

  function apply() {
    const result = validateBatchValue(draft, session)
    result.lines.forEach((line) => state.addToDisplay(line))
    if (result.ok && result.count != null) {
      state.setRedeemCount(result.count)
      onClose()
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div
        className="w-full max-w-md border-2 border-[#65ff63] bg-[#0a290a] p-4 font-mono text-[#65ff63] shadow-2xl"
        role="dialog"
        aria-labelledby="batch-sheet-title"
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#65ff63] pb-2">
          <h2 id="batch-sheet-title" className="text-xs font-bold uppercase tracking-widest">
            !! Batch
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-xs uppercase tracking-widest text-[#65ff63]/70 hover:text-[#65ff63]"
          >
            Close
          </button>
        </div>

        <p className="mb-4 text-xs text-[#65ff63]/80">
          How many rewards to redeem in one transaction? (max {max})
        </p>

        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => bump(-1)}
            disabled={draft <= 1}
            className="flex h-11 w-11 items-center justify-center border border-[#65ff63] text-lg transition-colors enabled:hover:bg-[#1a5f1a] disabled:opacity-40"
            aria-label="Decrease batch size"
          >
            −
          </button>
          <span className="min-w-[3ch] text-center text-2xl tabular-nums">
            {draft}
          </span>
          <button
            type="button"
            onClick={() => bump(1)}
            disabled={draft >= max}
            className="flex h-11 w-11 items-center justify-center border border-[#65ff63] text-lg transition-colors enabled:hover:bg-[#1a5f1a] disabled:opacity-40"
            aria-label="Increase batch size"
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={apply}
          className="mt-5 w-full min-h-11 border border-[#65ff63] text-sm uppercase tracking-widest transition-colors hover:bg-[#1a5f1a]"
        >
          Apply
        </button>
      </div>
    </div>
  )
}
