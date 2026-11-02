"use client"

import React from 'react'
import { TypewriterText } from '../lcd-terminal/typewriter-text'
import { LandingAttractDisplay } from '../lcd-terminal/landing-attract-display'
import { useAttractPhrase } from '@/hooks/use-attract-phrase'
import { REDEEM_ATTRACT_PHRASES } from '../lcd-terminal/landing-attract'
import { formatTezLabelFromMutez } from '@/lib/format-tez'
import { MediaImage } from '@/components/ui/media-image'
import { rewardMediaCandidates } from '@/lib/reward-media-url'
import { applyTextGlitch as applyLetterGlitch } from '@/lib/glitch-utils'
import { useIdleGlitchPulse } from '@/hooks/use-idle-glitch-pulse'
import type { CampaignProps } from '@/lib/burn-redeem-types'
import type { useBurnRedeemState } from '@/hooks/use-burn-redeem-state'
import { computeRedeemAmountBreakdown } from '@/lib/factory'

type BurnRedeemState = ReturnType<typeof useBurnRedeemState>

interface MobileRedeemStepProps {
  campaign: CampaignProps | null
  state: BurnRedeemState
}

export function MobileRedeemStep({ campaign, state }: MobileRedeemStepProps) {
  const glitchClass = state.severeGlitchMode
    ? 'animate-glitch-severe'
    : state.textGlitchEffect
      ? 'animate-glitch'
      : ''

  const showLandingAttract =
    state.systemPowered && state.redeemDisplayBooted && state.isConnected && !state.isCampaignMode
  const showAwaitingWallet = state.systemPowered && state.redeemDisplayBooted && !state.isConnected
  const showRedeemMainContent =
    state.systemPowered &&
    state.redeemDisplayBooted &&
    state.isCampaignMode &&
    state.isConnected
  const attractPhrase = useAttractPhrase(REDEEM_ATTRACT_PHRASES, showLandingAttract, 1)

  const rewardBalance = campaign?.campaignData.reward_balance ?? 0
  const limitReached = state.isCampaignMode && state.redeemsRemaining === 0
  const showRewardPreview = state.effectiveRedeemTokens.length > 0
  const redeemPreviewLocked =
    state.isCampaignMode &&
    (!state.hasRedeemCredits || limitReached || rewardBalance <= 0)

  const creditsCost = state.redeemCount * state.creditsPerRedeem
  const creditsNeeded = campaign
    ? Math.max(0, creditsCost - (campaign.redeemCredits ?? 0))
    : 0

  const creatorFeeMutez =
    state.isCampaignMode && campaign?.campaignData
      ? (campaign.campaignData.redeem_fee ?? 0)
      : 0
  const redeemCost =
    state.isCampaignMode && campaign
      ? computeRedeemAmountBreakdown({
          creatorFeeMutez,
          quantity: state.redeemCount,
          defaultFeeMutez: campaign.redeemDefaultFeeMutez ?? 0,
          platformSurchargePerThousand: campaign.redeemPlatformSurchargePerThousand ?? 0,
        })
      : null

  const rewardToken = state.effectiveRedeemTokens[0]

  const idleGlitchRedeemTitle = useIdleGlitchPulse(
    Boolean(showRewardPreview && showRedeemMainContent && state.redeemDisplayBooted && state.systemPowered),
  )

  const redeemTitleRendered =
    state.severeGlitchMode || idleGlitchRedeemTitle
      ? applyLetterGlitch(rewardToken?.name ?? '', {
          severe: state.severeGlitchMode,
          textGlitch: idleGlitchRedeemTitle && !state.severeGlitchMode,
        })
      : (rewardToken?.name ?? '')

  if (!state.systemPowered) {
    return <div className="h-full min-h-[240px] bg-[#0a290a]/55" aria-hidden />
  }

  if (!state.redeemDisplayBooted) {
    return (
      <div className="flex h-full min-h-[240px] flex-col items-center justify-center bg-[#0a290a]/55 p-6 text-center font-mono text-xs text-[#65ff63]">
        <TypewriterText text="INITIALIZING REDEEM MODULE..." severeGlitch={state.severeGlitchMode} />
        <div className="mt-4 h-12 w-12 animate-spin rounded-full border-4 border-[#65ff63] border-t-transparent" />
      </div>
    )
  }

  if (showAwaitingWallet) {
    return (
      <div className="flex h-full min-h-[240px] flex-col items-center justify-center bg-[#0a290a]/55 p-6 text-center font-mono text-xs text-[#65ff63]">
        <TypewriterText text="AWAITING WALLET CONNECTION" severeGlitch={state.severeGlitchMode} />
        <button
          type="button"
          onClick={() => void state.connectWallet()}
          disabled={state.isConnecting}
          className="mt-4 min-h-11 rounded-full border border-[#65ff63] px-4 font-mono text-xs uppercase tracking-widest text-[#65ff63] hover:bg-[#1a5f1a]"
        >
          {state.isConnecting ? 'Connecting…' : 'Connect wallet'}
        </button>
      </div>
    )
  }

  if (showLandingAttract) {
    return (
      <div className="flex h-full min-h-[240px] items-center justify-center bg-[#0a290a]/55 p-4">
        <LandingAttractDisplay
          variant="redeem"
          phrase={attractPhrase}
          severeGlitchMode={state.severeGlitchMode}
          glitchClass={glitchClass}
        />
      </div>
    )
  }

  if (state.redeemStatus === 'redeeming') {
    return (
      <div className="flex h-full min-h-[240px] flex-col items-center justify-center bg-[#0a290a]/55 p-6 text-center font-mono text-xs text-[#65ff63]">
        <TypewriterText text="AWAITING WALLET CONFIRMATION" severeGlitch={state.severeGlitchMode} />
        <p className="mt-2 text-[10px] uppercase tracking-wide text-[#65ff63]/85">Signing redeem</p>
        <div className="mt-4 h-12 w-12 animate-spin rounded-full border-4 border-[#65ff63] border-t-transparent" />
      </div>
    )
  }

  if (!showRedeemMainContent) {
    return (
      <div className="flex h-full min-h-[240px] items-center justify-center bg-[#0a290a]/55 p-6 font-mono text-xs text-[#65ff63]">
        <TypewriterText text="AWAITING WALLET CONNECTION" severeGlitch={state.severeGlitchMode} />
      </div>
    )
  }

  if (!showRewardPreview || !rewardToken) {
    return (
      <div className="flex h-full min-h-[200px] items-center justify-center p-6 text-center font-mono text-xs text-[#65ff63]">
        <TypewriterText text="NO TOKEN AVAILABLE FOR REDEEM" severeGlitch={state.severeGlitchMode} />
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-[280px] flex-col bg-[#126d12]/55">
      <div className="flex items-center justify-between border-b border-zinc-800 bg-[#0a330a] px-3 py-2 font-mono text-[10px] uppercase text-[#65ff63]">
        <span>Credits {campaign?.redeemCredits ?? 0}</span>
        <span>
          {redeemCost != null && redeemCost.totalMutez > 0
            ? `Cost ${formatTezLabelFromMutez(redeemCost.totalMutez)}`
            : 'No cost'}
        </span>
        {rewardBalance > 0 && (
          <span className="text-amber-400">{rewardBalance} left</span>
        )}
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4">
        <p
          className={`max-w-full break-words px-2 text-center font-mono text-[10px] ${
            redeemPreviewLocked ? 'text-zinc-400' : 'text-[#65ff63]'
          }`}
        >
          {redeemTitleRendered}
        </p>

        <div
          className={`relative mx-auto aspect-square h-[min(40dvh,240px)] w-[min(40dvh,240px)] max-w-full overflow-hidden rounded bg-[#0c3d0c]/80 ${
            redeemPreviewLocked ? 'grayscale opacity-75' : ''
          }`}
        >
          <MediaImage
            candidates={rewardMediaCandidates(rewardToken)}
            alt={rewardToken.name || `Reward #${rewardToken.id}`}
            className="absolute inset-0 h-full w-full object-contain"
          />
          {state.redeemCount > 1 && (
            <div className="pointer-events-none absolute right-1 top-1 z-[5] rounded border border-[#65ff63] bg-[#0a290a]/55 px-1.5 py-0.5 font-mono text-[10px] text-[#65ff63]">
              x{state.redeemCount}
            </div>
          )}
        </div>

        {redeemPreviewLocked && !limitReached && rewardBalance > 0 && creditsNeeded > 0 && (
          <p className="text-center font-mono text-[10px] leading-snug text-zinc-400">
            Earn credits in Burn — {creditsNeeded} more needed
          </p>
        )}
        {campaign && redeemCost && (
          <p className="text-center font-mono text-[10px] leading-snug text-zinc-400">
            {redeemCost.usesDefaultFee
              ? 'Creator fee is 0. Default redeem fee applies.'
              : 'Total includes creator fee and one platform surcharge.'}
          </p>
        )}
        {redeemPreviewLocked && rewardBalance <= 0 && (
          <p className="text-center font-mono text-[10px] text-red-400/95">Rewards sold out</p>
        )}
        {limitReached && (
          <p className="text-center font-mono text-[10px] text-red-300">
            Redeem limit reached for this wallet
          </p>
        )}
      </div>
    </div>
  )
}
