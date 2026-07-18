"use client"

import React from 'react'
import { TypewriterText } from '../lcd-terminal/typewriter-text'
import { BurnSelectionGrid } from '../lcd-terminal/burn/burn-selection-grid'
import { BurnConfirmCarousel } from '../lcd-terminal/burn/burn-confirm-carousel'
import { LandingAttractDisplay } from '../lcd-terminal/landing-attract-display'
import { useAttractPhrase } from '@/hooks/use-attract-phrase'
import { BURN_ATTRACT_PHRASES } from '../lcd-terminal/landing-attract'
import type { CampaignProps } from '@/lib/burn-redeem-types'
import type { useBurnRedeemState } from '@/hooks/use-burn-redeem-state'

type BurnRedeemState = ReturnType<typeof useBurnRedeemState>

interface MobileBurnStepProps {
  campaign: CampaignProps | null
  state: BurnRedeemState
}

export function MobileBurnStep({ campaign, state }: MobileBurnStepProps) {
  const glitchClass = state.severeGlitchMode
    ? 'animate-glitch-severe'
    : state.textGlitchEffect
      ? 'animate-glitch'
      : ''

  const showLandingAttract =
    state.systemPowered && state.burnDisplayBooted && state.isConnected && !state.isCampaignMode
  const showAwaitingWallet = state.systemPowered && state.burnDisplayBooted && !state.isConnected
  const showTokenSelect =
    state.systemPowered && state.burnDisplayBooted && state.isCampaignMode && state.isConnected
  const attractPhrase = useAttractPhrase(BURN_ATTRACT_PHRASES, showLandingAttract)
  const showPreview =
    state.burnSelectionPhase === 'confirm' && state.selectedBurnTokens.length > 0

  if (!state.systemPowered) {
    return (
      <div className="flex h-full min-h-[240px] items-center justify-center bg-[#0a290a] font-mono text-xs text-[#0a290a]">
        OFF
      </div>
    )
  }

  if (!state.burnDisplayBooted) {
    return (
      <div className="flex h-full min-h-[240px] flex-col items-center justify-center p-6 text-center font-mono text-xs text-[#65ff63]">
        <TypewriterText text="INITIALIZING BURN MODULE..." severeGlitch={state.severeGlitchMode} />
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
          variant="burn"
          phrase={attractPhrase}
          severeGlitchMode={state.severeGlitchMode}
          glitchClass={glitchClass}
        />
      </div>
    )
  }

  if (!showTokenSelect) {
    return (
      <div className="flex h-full min-h-[240px] items-center justify-center p-6 font-mono text-xs text-[#65ff63]">
        <TypewriterText text="AWAITING WALLET CONNECTION" severeGlitch={state.severeGlitchMode} />
      </div>
    )
  }

  if (state.burnedDisplayPhase === 'gone') {
    return (
      <div className="flex h-full min-h-[200px] flex-col items-center justify-center p-6 text-center font-mono text-xs text-[#65ff63]">
        <TypewriterText text="ITEM BURNED" severeGlitch={state.severeGlitchMode} />
        <p className="mt-2 opacity-90">Switch to REDEEM to claim your reward.</p>
      </div>
    )
  }

  if (showPreview) {
    return (
      <div className="flex h-full min-h-[280px] flex-col bg-[#126d12] p-3">
        <BurnConfirmCarousel
          items={state.selectedBurnTokens}
          isFragmenting={state.burnedDisplayPhase === 'fragmenting'}
          severeGlitchMode={state.severeGlitchMode}
          displayShake={state.displayShake}
          displayOffset={state.displayOffset}
        />
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-[280px] flex-col bg-[#126d12]">
      <div className="border-b border-zinc-800 bg-[#0a330a] px-3 py-2">
        <p className="font-mono text-[10px] uppercase text-[#65ff63]">
          {state.selectedBurnTokens.length === 0
            ? 'Tap tokens to burn'
            : `${state.totalCreditsFromSelection} credit(s) selected`}
        </p>
      </div>
      <BurnSelectionGrid
        tokens={state.effectiveBurnTokens}
        selectedItems={state.selectedBurnTokens}
        burnAmount={state.burnAmount}
        burnAmountByTokenId={state.burnAmountByTokenId}
        severeGlitchMode={state.severeGlitchMode}
        displayShake={state.displayShake}
        displayOffset={state.displayOffset}
        isTextGlitching={state.textGlitchEffect}
        onToggle={state.toggleBurnToken}
        onUpdateAmount={state.updateBurnTokenAmount}
        touchFriendly
      />
    </div>
  )
}
