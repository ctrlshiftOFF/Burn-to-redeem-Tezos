"use client"

import React from 'react'
import { TypewriterText } from '../lcd-terminal/typewriter-text'
import { LandingAttractDisplay } from '../lcd-terminal/landing-attract-display'
import { useAttractPhrase } from '@/hooks/use-attract-phrase'
import { REDEEM_ATTRACT_PHRASES } from '../lcd-terminal/landing-attract'
import { formatTezFromMutez } from '@/lib/format-tez'
import {
  normalizeRewardMediaUrl,
  FALLBACK_REWARD_IMAGE,
} from '@/lib/reward-media-url'
import { applyTextGlitch as applyLetterGlitch } from '@/lib/glitch-utils'
import { useIdleGlitchPulse } from '@/hooks/use-idle-glitch-pulse'
import type { CampaignProps } from '@/lib/burn-redeem-types'
import type { useBurnRedeemState } from '@/hooks/use-burn-redeem-state'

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

  const redeemFeeMutez =
    state.isCampaignMode && campaign?.campaignData
      ? (campaign.campaignData.redeem_fee ?? 0)
      : 0

  const rewardToken = state.effectiveRedeemTokens[0]
  const rewardMediaSrc = rewardToken ? normalizeRewardMediaUrl(rewardToken.image) : ''
  const rewardMediaKey = rewardToken ? `${rewardToken.id}-${rewardMediaSrc}` : ''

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

  const [rewardMediaLoaded, setRewardMediaLoaded] = React.useState(false)

  React.useEffect(() => {
    setRewardMediaLoaded(false)
  }, [rewardMediaKey])

  if (!state.systemPowered) {
    return (
      <div className="flex h-full min-h-[240px] items-center justify-center bg-[#0a290a] font-mono text-xs text-[#0a290a]">
        OFF
      </div>
    )
  }

  if (!state.redeemDisplayBooted) {
    return (
      <div className="flex h-full min-h-[240px] flex-col items-center justify-center p-6 text-center font-mono text-xs text-[#65ff63]">
        <TypewriterText text="INITIALIZING REDEEM MODULE..." severeGlitch={state.severeGlitchMode} />
        <div className="mt-4 h-12 w-12 animate-spin rounded-full border-4 border-[#65ff63] border-t-transparent" />
      </div>
    )
  }

  if (showAwaitingWallet) {
    return (
      <div className="flex h-full min-h-[240px] flex-col items-center justify-center p-6 text-center font-mono text-xs text-[#65ff63]">
        <TypewriterText text="AWAITING WALLET CONNECTION" severeGlitch={state.severeGlitchMode} />
        <button
          type="button"
          onClick={() => void state.connectWallet()}
          disabled={state.isConnecting}
          className="mt-4 min-h-11 rounded-lg border border-[#65ff63] px-4 font-mono text-xs uppercase tracking-widest text-[#65ff63] hover:bg-[#1a5f1a]"
        >
          {state.isConnecting ? 'Connecting…' : 'Connect wallet'}
        </button>
      </div>
    )
  }

  if (showLandingAttract) {
    return (
      <div className="flex h-full min-h-[240px] items-center justify-center p-4">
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
      <div className="flex h-full min-h-[240px] flex-col items-center justify-center p-6 text-center font-mono text-xs text-[#65ff63]">
        <TypewriterText text="AWAITING WALLET CONFIRMATION" severeGlitch={state.severeGlitchMode} />
        <p className="mt-2 text-[10px] uppercase tracking-wide text-[#65ff63]/85">Signing redeem</p>
        <div className="mt-4 h-12 w-12 animate-spin rounded-full border-4 border-[#65ff63] border-t-transparent" />
      </div>
    )
  }

  if (!showRedeemMainContent) {
    return (
      <div className="flex h-full min-h-[240px] items-center justify-center p-6 font-mono text-xs text-[#65ff63]">
        <TypewriterText text="AWAITING WALLET CONNECTION" severeGlitch={state.severeGlitchMode} />
      </div>
    )
  }

  if (!showRewardPreview) {
    return (
      <div className="flex h-full min-h-[200px] items-center justify-center p-6 text-center font-mono text-xs text-[#65ff63]">
        <TypewriterText text="NO TOKEN AVAILABLE FOR REDEEM" severeGlitch={state.severeGlitchMode} />
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-[280px] flex-col bg-[#126d12]">
      <div className="flex items-center justify-between border-b border-zinc-800 bg-[#0a330a] px-3 py-2 font-mono text-[10px] uppercase text-[#65ff63]">
        <span>Credits {campaign?.redeemCredits ?? 0}</span>
        <span>
          {redeemFeeMutez > 0
            ? `Fee ${formatTezFromMutez(redeemFeeMutez)} TEZ`
            : 'No fee'}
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
          className={`relative inline-flex max-w-full overflow-hidden rounded transition-opacity ${
            redeemPreviewLocked ? 'grayscale opacity-75' : ''
          }`}
        >
          <img
            key={rewardMediaKey}
            src={rewardMediaSrc}
            alt=""
            className={`block max-h-[min(45dvh,320px)] max-w-full rounded object-contain ${
              rewardMediaLoaded ? 'opacity-100' : 'opacity-0'
            }`}
            loading="lazy"
            decoding="async"
            onLoad={() => setRewardMediaLoaded(true)}
            onError={(e) => {
              const el = e.currentTarget
              if (!el.src.includes('placekitten.com')) {
                setRewardMediaLoaded(false)
                el.src = FALLBACK_REWARD_IMAGE
                return
              }
              setRewardMediaLoaded(true)
            }}
          />
          {state.redeemCount > 1 && (
            <div className="pointer-events-none absolute right-1 top-1 rounded border border-[#65ff63] bg-[#0a290a] px-1.5 py-0.5 font-mono text-[10px] text-[#65ff63]">
              x{state.redeemCount}
            </div>
          )}
        </div>

        {redeemPreviewLocked && !limitReached && rewardBalance > 0 && creditsNeeded > 0 && (
          <p className="text-center font-mono text-[10px] leading-snug text-zinc-400">
            Earn credits in Burn — {creditsNeeded} more needed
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
