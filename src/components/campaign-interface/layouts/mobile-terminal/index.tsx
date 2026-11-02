"use client"

import React from 'react'
import { Background } from '../lcd-terminal/background'
import { TxConfirmDialog } from '@/components/ui/tx-confirm-dialog'
import { rewardMediaCandidates } from '@/lib/reward-media-url'
import type { CampaignLayoutProps } from '../lcd-terminal'
import { GuidedStepHeader, type GuidedStep } from './guided-step-header'
import { ActivityFeed } from './activity-feed'
import { ActionChips } from './action-chips'
import { MobileBurnStep } from './mobile-burn-step'
import { MobileRedeemStep } from './mobile-redeem-step'
import { BatchRedeemSheet } from './batch-redeem-sheet'
import { MobileConfirmDialog } from './mobile-confirm-dialog'
import { BURN_BLOCKED_BY_REDEEM_LIMIT_LINES } from '../lcd-terminal/terminal-messages'
import { computeRedeemAmountMutez, computeRedeemConfirmPayout } from '@/lib/factory'
import { registerMobileTerminalPower } from '@/lib/mobile-terminal-power-bridge'

export function MobileTerminalLayout({ campaign, state }: CampaignLayoutProps) {
  const [guidedStep, setGuidedStep] = React.useState<GuidedStep>('burn')
  const [batchSheetOpen, setBatchSheetOpen] = React.useState(false)
  const [showOverBurnWarning, setShowOverBurnWarning] = React.useState(false)

  const canJumpToRedeem =
    state.isCampaignMode && (campaign?.redeemCredits ?? 0) > 0
  const campaignTitle = campaign?.campaignData.name?.trim() || ''

  React.useEffect(() => {
    registerMobileTerminalPower({
      systemPowered: state.systemPowered,
      toggleSystemPower: state.toggleSystemPower,
    })
    return () => registerMobileTerminalPower(null)
  }, [state.systemPowered, state.toggleSystemPower])

  React.useEffect(() => {
    if (state.burnedDisplayPhase === 'gone') {
      setGuidedStep('redeem')
    }
  }, [state.burnedDisplayPhase])

  const redeemLimitReached =
    state.isCampaignMode &&
    Number.isFinite(state.redeemsRemaining) &&
    state.redeemsRemaining <= 0

  const canBurn =
    state.systemPowered &&
    state.isCampaignMode &&
    state.isConnected &&
    state.totalCreditsFromSelection >= 1 &&
    state.burnSelectionPhase === 'confirm' &&
    state.hasRewardAvailable &&
    state.burnedDisplayPhase !== 'gone' &&
    !redeemLimitReached

  const handleBurnClick = React.useCallback(() => {
    if (
      state.isCampaignMode &&
      Number.isFinite(state.redeemsRemaining) &&
      state.redeemsRemaining <= 0
    ) {
      BURN_BLOCKED_BY_REDEEM_LIMIT_LINES.forEach(line => state.addToDisplay(line))
      return
    }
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
    state.isCampaignMode,
    state.redeemsRemaining,
    state.rewardsRemaining,
    state.totalCreditsFromSelection,
    state.startProcess,
    state.addToDisplay,
  ])

  function renderPrimaryCta() {
    // Power off → Connect wallet starts boot (+ wallet when disconnected).
    if (!state.systemPowered) {
      return (
        <button
          type="button"
          onClick={() => state.toggleSystemPower()}
          disabled={state.isBooting}
          className="w-full min-h-12 rounded-full border border-[#65ff63] font-mono text-sm uppercase tracking-widest text-[#65ff63] hover:bg-[#1a5f1a]/40 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {state.isBooting ? 'Starting…' : 'Connect wallet'}
        </button>
      )
    }

    if (!state.isConnected) {
      return (
        <button
          type="button"
          onClick={() => void state.connectWallet()}
          disabled={state.isConnecting || state.isBooting}
          className="w-full min-h-12 rounded-full border border-[#65ff63] font-mono text-sm uppercase tracking-widest text-[#65ff63] hover:bg-[#1a5f1a]/40 disabled:opacity-50"
        >
          {state.isConnecting || state.isBooting ? 'Connecting…' : 'Connect wallet'}
        </button>
      )
    }

    if (guidedStep === 'redeem') {
      return (
        <button
          type="button"
          onClick={state.doRedeem}
          disabled={!state.canRedeem || state.redeemStatus === 'redeeming'}
          className="w-full min-h-12 rounded-full bg-[#1a5f1a] font-mono text-sm uppercase tracking-widest text-[#65ff63] shadow-lg enabled:hover:bg-[#227022] disabled:cursor-not-allowed disabled:opacity-40"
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
          className="w-full min-h-12 rounded-full bg-[#1a5f1a] font-mono text-sm uppercase tracking-widest text-[#65ff63] shadow-lg hover:bg-[#227022]"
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
          className="w-full min-h-12 rounded-full bg-[#1a5f1a] font-mono text-sm uppercase tracking-widest text-[#65ff63] shadow-lg enabled:hover:bg-[#227022] disabled:cursor-not-allowed disabled:opacity-40"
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
          className="min-h-12 flex-1 rounded-full border border-[#65ff63]/60 font-mono text-sm uppercase tracking-widest text-[#65ff63] hover:bg-[#1a5f1a]/30"
        >
          Back
        </button>
        <button
          type="button"
          onClick={handleBurnClick}
          disabled={!canBurn || state.burnedDisplayPhase === 'fragmenting'}
          className="min-h-12 flex-[2] rounded-full bg-[#1a5f1a] font-mono text-sm uppercase tracking-widest text-[#65ff63] shadow-lg enabled:hover:bg-[#227022] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Burn
        </button>
      </div>
    )
  }

  const primaryCta = renderPrimaryCta()

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#03622c] select-none">
      <Background
        systemPowered={state.systemPowered}
        overlayCrescendo={state.overlayCrescendo}
        severeGlitchMode={state.severeGlitchMode}
      />

      <div className="relative z-20 flex min-h-0 flex-1 flex-col gap-3 px-3 pt-12 pb-[env(safe-area-inset-bottom)]">
        <div className="flex min-h-8 shrink-0 items-center justify-center py-1">
          <span
            className={`min-w-0 max-w-full truncate text-center font-mono text-sm uppercase tracking-[0.18em] ${
              state.systemPowered ? 'text-[#65ff63]' : 'text-[#65ff63]/25'
            }`}
            title={campaignTitle || 'Burn to Redeem'}
          >
            {campaignTitle || 'Burn to Redeem'}
          </span>
        </div>

        <ActivityFeed
          displayLog={state.displayLog}
          displayRef={state.displayRef}
          systemPowered={state.systemPowered}
        />

        <ActionChips
          state={state}
          campaign={campaign}
          guidedStep={guidedStep}
          onOpenBatch={() => setBatchSheetOpen(true)}
          onGoToRedeem={() => setGuidedStep('redeem')}
        />

        <div className="flex min-h-0 flex-1 flex-col">
          <GuidedStepHeader
            step={guidedStep}
            burnSubPhase={state.burnSelectionPhase}
            canJumpToRedeem={canJumpToRedeem}
            onStepChange={setGuidedStep}
            systemPowered={state.systemPowered}
          />
          <div className="min-h-0 flex-1 overflow-hidden border border-[#65ff63]/20 bg-[#0a290a]/55 shadow-inner">
            {guidedStep === 'burn' ? (
              <MobileBurnStep campaign={campaign} state={state} />
            ) : (
              <MobileRedeemStep campaign={campaign} state={state} />
            )}
          </div>
        </div>

        <div className="flex-shrink-0 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {primaryCta}
        </div>
      </div>

      <BatchRedeemSheet
        open={batchSheetOpen}
        state={state}
        campaign={campaign}
        onClose={() => setBatchSheetOpen(false)}
      />

      <MobileConfirmDialog
        open={showOverBurnWarning}
        title="Confirm over-burn"
        message="This burn earns more credits than you can redeem under current limits. Excess credits will be unusable. Continue anyway?"
        confirmLabel="Yes"
        cancelLabel="No"
        onConfirm={() => {
          setShowOverBurnWarning(false)
          state.startProcess()
        }}
        onCancel={() => setShowOverBurnWarning(false)}
      />

      {state.redeemConfirm && campaign && (() => {
        const reward = state.effectiveRedeemTokens[0]
        const qty = state.redeemConfirm.qty
        const editions = qty * (campaign.campaignData.reward_amount || 1)
        const redeemAmountMutez = computeRedeemAmountMutez({
          creatorFeeMutez: campaign.campaignData.redeem_fee || 0,
          quantity: qty,
          defaultFeeMutez: campaign.redeemDefaultFeeMutez ?? 0,
          platformSurchargePerThousand: campaign.redeemPlatformSurchargePerThousand ?? 0,
        })
        const payout = computeRedeemConfirmPayout({
          creatorFeeMutez: campaign.campaignData.redeem_fee || 0,
          quantity: qty,
          defaultFeeMutez: campaign.redeemDefaultFeeMutez ?? 0,
          platformSurchargePerThousand: campaign.redeemPlatformSurchargePerThousand ?? 0,
          customSplit: campaign.redeemFeeSplit,
          minFeeCommunityPerThousand: campaign.redeemMinFeeCommunityPerThousand,
        })
        return (
          <TxConfirmDialog
            open
            title="Confirm redeem"
            receive={
              reward
                ? {
                    label: `${editions} × ${reward.name}`,
                    imageCandidates: rewardMediaCandidates(reward),
                    sub: `Token #${reward.id}`,
                  }
                : undefined
            }
            payTez={(payout?.totalMutez ?? redeemAmountMutez) / 1_000_000}
            payLabel="Total redeem cost"
            payout={payout}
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
