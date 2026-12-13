"use client"

import React from 'react'
import { Background } from './background'
import { CablesCanvas } from './cables-canvas'
import { ControlPanel } from './control-panel'
import { BurnPanel } from './burn-panel'
import { RedeemPanel } from './redeem-panel'
import { TxConfirmDialog } from '@/components/ui/tx-confirm-dialog'
import { rewardMediaCandidates } from '@/lib/reward-media-url'
import type { CampaignProps } from '@/lib/burn-redeem-types'
import type { useBurnRedeemState } from '@/hooks/use-burn-redeem-state'
import { computeRedeemAmountMutez, computeRedeemConfirmPayout } from '@/lib/factory'
import { useLcdPanelFit } from '@/hooks/use-lcd-panel-fit'

type BurnRedeemState = ReturnType<typeof useBurnRedeemState>

export interface CampaignLayoutProps {
  campaign: CampaignProps | null
  state: BurnRedeemState
}

export function LcdTerminalLayout({ campaign, state }: CampaignLayoutProps) {
  const [isCollapsed, setIsCollapsed] = React.useState(false)
  const [isImpacting, setIsImpacting] = React.useState(false)
  const impactTimerRef = React.useRef<NodeJS.Timeout | null>(null)
  const panelRowRef = React.useRef<HTMLDivElement | null>(null)
  const panelFit = useLcdPanelFit(panelRowRef)

  const handleImpact = React.useCallback(() => {
    if (!state.severeGlitchMode) return

    setIsImpacting(true)
    if (impactTimerRef.current) clearTimeout(impactTimerRef.current)
    impactTimerRef.current = setTimeout(() => {
      setIsImpacting(false)
    }, 150)
  }, [state.severeGlitchMode])

  React.useEffect(() => {
    if (state.burnSignatureAccepted) {
      setIsCollapsed(true)
    } else {
      setIsImpacting(false)
    }
  }, [state.burnSignatureAccepted])

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#03622c] select-none">
      <Background
        systemPowered={state.systemPowered}
        overlayCrescendo={state.overlayCrescendo}
        severeGlitchMode={state.severeGlitchMode}
      />
      <CablesCanvas
        systemPowered={state.systemPowered}
        severeGlitchMode={state.severeGlitchMode}
        onImpact={handleImpact}
      />
      <div className="relative z-20 flex flex-col flex-1 min-h-0 w-full mx-auto px-2 py-1 sm:p-3 overflow-hidden">
        <div
          ref={panelRowRef}
          className="flex min-h-0 w-full flex-1 flex-row items-center justify-center py-[2vh]"
          style={
            {
              gap: panelFit.gapPx > 0 ? panelFit.gapPx : undefined,
              ['--lcd-panel-w' as string]:
                panelFit.panelWidthPx > 0 ? `${panelFit.panelWidthPx}px` : '52vh',
              ['--lcd-panel-h' as string]:
                panelFit.panelHeightPx > 0 ? `${panelFit.panelHeightPx}px` : '75vh',
            } as React.CSSProperties
          }
        >
          <ControlPanel
            systemPowered={state.systemPowered}
            isButtonPressed={state.isButtonPressed}
            controlDisplayBooted={state.controlDisplayBooted}
            displayLog={state.displayLog}
            displayRef={state.displayRef}
            displayGlitch={state.displayGlitch}
            severeGlitchMode={isImpacting}
            isCollapsed={isCollapsed}
            displayFlicker={state.displayFlicker}
            displayShake={state.displayShake}
            displayOffset={state.displayOffset}
            textGlitchEffect={state.textGlitchEffect}
            isConnected={state.isConnected}
            userAddress={state.userAddress}
            isCampaignMode={state.isCampaignMode}
            campaign={campaign}
            redeemCredits={state.isCampaignMode ? (campaign?.redeemCredits ?? 0) : 0}
            hasRewardAvailable={state.hasRewardAvailable}
            canBurn={state.canBurn}
            gracePeriodSeconds={state.gracePeriodSeconds}
            isAdmin={state.isAdmin}
            isPendingAdmin={state.isPendingAdmin}
            applyTextGlitch={state.applyTextGlitch}
            toggleSystemPower={state.toggleSystemPower}
            startProcess={state.startProcess}
            doRedeem={state.doRedeem}
            burnedDisplayPhase={state.burnedDisplayPhase}
            burnSelectionPhase={state.burnSelectionPhase}
            selectedBurnCount={state.selectedBurnTokens.length}
            effectiveBurnTokensCount={state.effectiveBurnTokens.length}
            canRedeem={state.canRedeem}
            addToDisplay={state.addToDisplay}
            clearDisplay={state.clearDisplay}
            setRedeemCount={state.setRedeemCount}
            redeemCount={state.redeemCount}
            maxRedeemable={state.maxRedeemable}
            redeemsRemaining={state.redeemsRemaining}
            redeemStatus={state.redeemStatus}
            creditsPerRedeem={state.creditsPerRedeem}
            effectiveRedeemTokensCount={state.effectiveRedeemTokens.length}
            connectWallet={state.connectWallet}
            isConnecting={state.isConnecting}
            batchPromptSignal={state.batchPromptSignal}
          />
          <BurnPanel
            systemPowered={state.systemPowered}
            burnDisplayBooted={state.burnDisplayBooted}
            severeGlitchMode={isImpacting}
            isCollapsed={isCollapsed}
            displayFlicker={state.displayFlicker}
            displayShake={state.displayShake}
            displayOffset={state.displayOffset}
            textGlitchEffect={state.textGlitchEffect}
            selectedBurnTokens={state.selectedBurnTokens}
            burnSelectionPhase={state.burnSelectionPhase}
            setBurnSelectionPhase={state.setBurnSelectionPhase}
            burnedDisplayPhase={state.burnedDisplayPhase}
            effectiveBurnTokens={state.effectiveBurnTokens}
            isCampaignMode={state.isCampaignMode}
            canBurn={state.canBurn}
            burnAmount={state.burnAmount}
            burnAmountByTokenId={state.burnAmountByTokenId}
            totalCreditsFromSelection={state.totalCreditsFromSelection}
            isConnected={state.isConnected}
            addToDisplay={state.addToDisplay}
            toggleBurnToken={state.toggleBurnToken}
            updateBurnTokenAmount={state.updateBurnTokenAmount}
            clearSelectedBurnTokens={state.clearSelectedBurnTokens}
            resetToSelectMore={state.resetToSelectMore}
            startProcess={state.startProcess}
            redeemsRemaining={state.redeemsRemaining}
            rewardsRemaining={state.rewardsRemaining}
          />
          <RedeemPanel
            systemPowered={state.systemPowered}
            redeemDisplayBooted={state.redeemDisplayBooted}
            severeGlitchMode={isImpacting}
            isCollapsed={isCollapsed}
            displayFlicker={state.displayFlicker}
            displayShake={state.displayShake}
            displayOffset={state.displayOffset}
            textGlitchEffect={state.textGlitchEffect}
            selectedBurnTokens={state.selectedBurnTokens}
            effectiveRedeemTokens={state.effectiveRedeemTokens}
            isCampaignMode={state.isCampaignMode}
            campaign={campaign}
            creditsPerRedeem={state.creditsPerRedeem}
            isConnected={state.isConnected}
            hasRedeemCredits={state.hasRedeemCredits}
            canRedeem={state.canRedeem}
            redeemStatus={state.redeemStatus}
            redeemCount={state.redeemCount}
            redeemsRemaining={state.redeemsRemaining}
            maxRedeemable={state.maxRedeemable}
            doRedeem={state.doRedeem}
            requestBatchPrompt={state.requestBatchPrompt}
          />
        </div>
      </div>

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
