"use client"

import React from 'react'
import { Background } from '../lcd-terminal/background'
import { TxConfirmDialog } from '@/components/ui/tx-confirm-dialog'
import type { CampaignLayoutProps } from '../lcd-terminal'
import { GuidedStepHeader, type GuidedStep } from './guided-step-header'
import { ActivityFeed } from './activity-feed'
import { ActionChips } from './action-chips'
import { MobileBurnStep } from './mobile-burn-step'
import { MobileRedeemStep } from './mobile-redeem-step'
import { BatchRedeemSheet } from './batch-redeem-sheet'

export function MobileTerminalLayout({ campaign, state }: CampaignLayoutProps) {
  const [guidedStep, setGuidedStep] = React.useState<GuidedStep>('burn')
  const [batchSheetOpen, setBatchSheetOpen] = React.useState(false)
  const [showOverBurnWarning, setShowOverBurnWarning] = React.useState(false)

  const canJumpToRedeem =
    state.isCampaignMode && (campaign?.redeemCredits ?? 0) > 0

  React.useEffect(() => {
    if (state.burnedDisplayPhase === 'gone') {
      setGuidedStep('redeem')
    }
  }, [state.burnedDisplayPhase])

  const canBurn =
    state.systemPowered &&
    state.isCampaignMode &&
    state.isConnected &&
    state.totalCreditsFromSelection >= 1 &&
    state.burnSelectionPhase === 'confirm' &&
    state.hasRewardAvailable &&
    state.burnedDisplayPhase !== 'gone'

  const handleBurnClick = React.useCallback(() => {
    const limit = Math.min(state.redeemsRemaining, state.rewardsRemaining)
    if (
      limit !== Infinity &&
      limit > 0 &&
      state.totalCreditsFromSelection > limit
    ) {
      setShowOverBurnWarning(true)
      return
    }
    state.startProcess()
  }, [
    state.redeemsRemaining,
    state.rewardsRemaining,
    state.totalCreditsFromSelection,
    state.startProcess,
  ])

  function renderPrimaryCta() {
    if (!state.systemPowered) {
      return (
        <button
          type="button"
          onClick={state.toggleSystemPower}
          className="w-full min-h-12 rounded-lg bg-[#1a5f1a] font-mono text-sm uppercase tracking-widest text-[#65ff63] shadow-lg hover:bg-[#227022]"
        >
          Power on
        </button>
      )
    }

    if (!state.isConnected) {
      return (
        <button
          type="button"
          onClick={() => void state.connectWallet()}
          disabled={state.isConnecting}
          className="w-full min-h-12 rounded-lg border border-[#65ff63] font-mono text-sm uppercase tracking-widest text-[#65ff63] hover:bg-[#1a5f1a]/40 disabled:opacity-50"
        >
          {state.isConnecting ? 'Connecting…' : 'Connect wallet'}
        </button>
      )
    }

    if (guidedStep === 'redeem') {
      return (
        <button
          type="button"
          onClick={state.doRedeem}
          disabled={!state.canRedeem || state.redeemStatus === 'redeeming'}
          className="w-full min-h-12 rounded-lg bg-[#1a5f1a] font-mono text-sm uppercase tracking-widest text-[#65ff63] shadow-lg enabled:hover:bg-[#227022] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {state.redeemStatus === 'redeeming' ? 'Redeeming…' : 'Redeem'}
        </button>
      )
    }

    if (state.burnedDisplayPhase === 'gone') {
      return (
        <button
          type="button"
          onClick={() => setGuidedStep('redeem')}
          className="w-full min-h-12 rounded-lg bg-[#1a5f1a] font-mono text-sm uppercase tracking-widest text-[#65ff63] shadow-lg hover:bg-[#227022]"
        >
          Go to redeem
        </button>
      )
    }

    if (state.burnSelectionPhase === 'select') {
      return (
        <button
          type="button"
          onClick={() => state.setBurnSelectionPhase('confirm')}
          disabled={state.selectedBurnTokens.length === 0}
          className="w-full min-h-12 rounded-lg bg-[#1a5f1a] font-mono text-sm uppercase tracking-widest text-[#65ff63] shadow-lg enabled:hover:bg-[#227022] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Continue
        </button>
      )
    }

    return (
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            if (state.burnedDisplayPhase === 'gone') {
              state.resetToSelectMore()
            } else {
              state.setBurnSelectionPhase('select')
            }
          }}
          className="min-h-12 flex-1 rounded-lg border border-[#65ff63]/60 font-mono text-sm uppercase tracking-widest text-[#65ff63] hover:bg-[#1a5f1a]/30"
        >
          Back
        </button>
        <button
          type="button"
          onClick={handleBurnClick}
          disabled={!canBurn || state.burnedDisplayPhase === 'fragmenting'}
          className="min-h-12 flex-[2] rounded-lg bg-[#1a5f1a] font-mono text-sm uppercase tracking-widest text-[#65ff63] shadow-lg enabled:hover:bg-[#227022] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Burn
        </button>
      </div>
    )
  }

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#03622c] select-none">
      <Background
        systemPowered={state.systemPowered}
        overlayCrescendo={state.overlayCrescendo}
        severeGlitchMode={state.severeGlitchMode}
      />

      <div className="relative z-20 flex min-h-0 flex-1 flex-col px-3 pt-14 pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-center justify-between gap-3 py-2">
          <span
            className="min-w-0 flex-1 truncate font-mono text-[10px] uppercase tracking-[0.2em] text-[#65ff63]/80"
            title={
              campaign?.campaignData.name?.trim() ||
              (campaign ? 'Campaign' : 'Burn to Redeem')
            }
          >
            {campaign?.campaignData.name?.trim() ||
              (campaign ? 'Campaign' : 'Burn to Redeem')}
          </span>
          <button
            type="button"
            onClick={state.toggleSystemPower}
            className={`min-h-9 shrink-0 rounded-full border px-3 font-mono text-[10px] uppercase tracking-wider transition-colors ${
              state.systemPowered
                ? 'border-[#39ff14] text-[#39ff14]'
                : 'border-red-500/80 text-red-400'
            }`}
          >
            {state.systemPowered ? 'Power on' : 'Power off'}
          </button>
        </div>

        {state.systemPowered ? (
          <GuidedStepHeader
            step={guidedStep}
            burnSubPhase={state.burnSelectionPhase}
            canJumpToRedeem={canJumpToRedeem}
            onStepChange={setGuidedStep}
          />
        ) : null}

        <ActivityFeed
          displayLog={state.displayLog}
          displayRef={state.displayRef}
          systemPowered={state.systemPowered}
        />

        <ActionChips
          state={state}
          campaign={campaign}
          onOpenBatch={() => setBatchSheetOpen(true)}
        />

        <div className="mt-2 min-h-0 flex-1 overflow-hidden rounded-lg border border-zinc-700 bg-zinc-900/80 shadow-inner">
          {guidedStep === 'burn' ? (
            <MobileBurnStep campaign={campaign} state={state} />
          ) : (
            <MobileRedeemStep campaign={campaign} state={state} />
          )}
        </div>

        <div className="flex-shrink-0 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {renderPrimaryCta()}
        </div>
      </div>

      <BatchRedeemSheet
        open={batchSheetOpen}
        state={state}
        campaign={campaign}
        onClose={() => setBatchSheetOpen(false)}
      />

      {showOverBurnWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-xl border border-amber-700/60 bg-zinc-900 p-4">
            <p className="font-mono text-xs leading-relaxed text-amber-200">
              This burn earns more credits than you can redeem under current limits. Continue anyway?
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setShowOverBurnWarning(false)}
                className="min-h-10 flex-1 rounded border border-zinc-600 font-mono text-xs uppercase text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowOverBurnWarning(false)
                  state.startProcess()
                }}
                className="min-h-10 flex-1 rounded bg-amber-700/40 font-mono text-xs uppercase text-amber-100"
              >
                Burn anyway
              </button>
            </div>
          </div>
        </div>
      )}

      {state.redeemConfirm && campaign && (() => {
        const reward = state.effectiveRedeemTokens[0]
        const qty = state.redeemConfirm.qty
        const editions = qty * (campaign.campaignData.reward_amount || 1)
        return (
          <TxConfirmDialog
            open
            title="Confirm redeem"
            receive={
              reward
                ? {
                    label: `${editions} × ${reward.name}`,
                    imageCandidates: reward.image ? [reward.image] : undefined,
                    sub: `Token #${reward.id}`,
                  }
                : undefined
            }
            payTez={(campaign.campaignData.redeem_fee || 0) / 1_000_000}
            payLabel="Redeem fee"
            confirmLabel="Redeem"
            busy={state.redeemStatus === 'redeeming'}
            onConfirm={state.confirmRedeem}
            onCancel={state.cancelRedeem}
          />
        )
      })()}
    </div>
  )
}
