"use client"

import React from 'react'
import { motion } from 'framer-motion'
import { TypewriterText } from './typewriter-text'
import { LcdDisplayPanel } from './lcd-display-panel'
import { useAttractPhrase } from '@/hooks/use-attract-phrase'
import { BURN_ATTRACT_PHRASES } from './landing-attract'
import { LandingAttractDisplay } from './landing-attract-display'
import { PANEL_TITLE_BURN_MODULE, BURN_BLOCKED_BY_REDEEM_LIMIT_LINES } from './terminal-messages'
import { BurnSelectionGrid } from './burn/burn-selection-grid'
import { BurnConfirmCarousel } from './burn/burn-confirm-carousel'
import type { NFTToken } from '@/context/tezos-context'
import type { SelectedBurnItem } from '@/hooks/use-burn-redeem-state'

type BurnSelectionPhase = 'select' | 'confirm'

interface BurnPanelProps {
  systemPowered: boolean
  burnDisplayBooted: boolean
  severeGlitchMode: boolean
  displayFlicker: boolean
  displayShake: boolean
  displayOffset: boolean
  textGlitchEffect: boolean
  selectedBurnTokens: SelectedBurnItem[]
  burnSelectionPhase: BurnSelectionPhase
  setBurnSelectionPhase: (phase: BurnSelectionPhase) => void
  burnedDisplayPhase: 'idle' | 'fragmenting' | 'gone'
  effectiveBurnTokens: NFTToken[]
  isCampaignMode: boolean
  hasRewardAvailable?: boolean
  burnAmount: number
  burnAmountByTokenId: Record<string, number>
  totalCreditsFromSelection: number
  isConnected: boolean
  addToDisplay: (msg: string) => void
  toggleBurnToken: (token: NFTToken) => void
  updateBurnTokenAmount: (tokenId: string, amount: number) => void
  clearSelectedBurnTokens: () => void
  resetToSelectMore: () => void
  startProcess: () => void
  isCollapsed?: boolean
  redeemsRemaining: number
  rewardsRemaining: number
}

export function BurnPanel({
  systemPowered,
  burnDisplayBooted,
  severeGlitchMode,
  isCollapsed,
  displayFlicker,
  displayShake,
  displayOffset,
  textGlitchEffect,
  selectedBurnTokens,
  burnSelectionPhase,
  setBurnSelectionPhase,
  burnedDisplayPhase,
  effectiveBurnTokens,
  isCampaignMode,
  hasRewardAvailable = true,
  burnAmount,
  burnAmountByTokenId,
  totalCreditsFromSelection,
  isConnected,
  addToDisplay,
  toggleBurnToken,
  updateBurnTokenAmount,
  clearSelectedBurnTokens,
  resetToSelectMore,
  startProcess,
  redeemsRemaining,
  rewardsRemaining,
}: BurnPanelProps) {
  const [showOverBurnWarning, setShowOverBurnWarning] = React.useState(false)

  const handleBurnClick = React.useCallback(() => {
    if (Number.isFinite(redeemsRemaining) && redeemsRemaining <= 0) {
      BURN_BLOCKED_BY_REDEEM_LIMIT_LINES.forEach(line => addToDisplay(line))
      return
    }
    const limit = Math.min(redeemsRemaining, rewardsRemaining)
    // Warn if this burn will earn more credits than the user can ever redeem
    if (
      limit !== Infinity &&
      limit > 0 &&
      totalCreditsFromSelection > limit
    ) {
      setShowOverBurnWarning(true)
      return
    }
    startProcess()
  }, [
    redeemsRemaining,
    rewardsRemaining,
    totalCreditsFromSelection,
    startProcess,
    addToDisplay,
  ])

  const glitchClass = severeGlitchMode ? 'animate-glitch-severe' : textGlitchEffect ? 'animate-glitch' : ''
  const redeemLimitReached =
    isCampaignMode && Number.isFinite(redeemsRemaining) && redeemsRemaining <= 0
  const canBurn =
    systemPowered &&
    isCampaignMode &&
    isConnected &&
    totalCreditsFromSelection >= 1 &&
    burnSelectionPhase === 'confirm' &&
    hasRewardAvailable &&
    !redeemLimitReached
  const showLandingAttract = systemPowered && burnDisplayBooted && isConnected && !isCampaignMode
  const showAwaitingWallet = systemPowered && burnDisplayBooted && !isConnected
  const attractPhrase = useAttractPhrase(BURN_ATTRACT_PHRASES, showLandingAttract)
  const showBar = systemPowered && burnDisplayBooted
  const showPreview = burnSelectionPhase === 'confirm' && selectedBurnTokens.length > 0

  const title = (
    <div className="text-xs text-[#6bd865] flex justify-between items-center">
      <span className={`font-bold tracking-widest ${!systemPowered ? 'opacity-0' : ''} ${glitchClass}`}>
        {systemPowered && burnDisplayBooted ? (
          <TypewriterText text={PANEL_TITLE_BURN_MODULE} severeGlitch={severeGlitchMode} speed="fast" />
        ) : null}
      </span>
      <span
        className={`h-2 w-2 rounded-full ${
          systemPowered ? 'bg-[#39ff14] shadow-[0_0_6px_rgba(57,255,20,0.9)]' : 'bg-red-500'
        }`}
      />
    </div>
  )

  const showTokenSelect = systemPowered && burnDisplayBooted && isCampaignMode && isConnected

  const totalEditions = selectedBurnTokens.reduce((sum, item) => sum + item.amount, 0)
  const hasMultipleEditions = totalEditions > selectedBurnTokens.length
  const barStatusText = showLandingAttract
    ? 'INPUT: STANDBY'
    : selectedBurnTokens.length === 0
      ? 'SELECT TOKENS'
      : selectedBurnTokens.length === 1 && selectedBurnTokens[0].amount === 1
        ? `TOKEN #${selectedBurnTokens[0].token.id} ${totalCreditsFromSelection} CREDITS`
        : hasMultipleEditions
          ? `${selectedBurnTokens.length} TOKENS (${totalEditions} EDITIONS) ${totalCreditsFromSelection} CREDITS`
          : `${selectedBurnTokens.length} TOKENS SELECTED ${totalCreditsFromSelection} CREDITS`

  return (
    <motion.div
      animate={{
        rotate: isCollapsed ? -0.5 : 0,
      }}
      transition={{
        type: 'tween',
        duration: 0.8,
        ease: [0.25, 0.46, 0.45, 0.94],
        delay: 0.5
      }}
      style={{ transformOrigin: 'bottom center' }}
      className="h-[75vh] w-[52vh] flex-shrink-0 relative z-10"
    >
      <div className={`absolute inset-0 bg-zinc-800 rounded-lg border-2 border-zinc-600 p-2 sm:p-3 shadow-xl flex flex-col ${severeGlitchMode ? 'animate-intense-shake' : ''}`}>
        <div className="absolute top-3 left-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500" />
        <div className="absolute top-3 right-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500" />
        <div className="absolute bottom-3 left-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500" />
        <div className="absolute bottom-3 right-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500" />

        <LcdDisplayPanel
          title={title}
          booted={burnDisplayBooted}
          systemPowered={systemPowered}
          severeGlitchMode={severeGlitchMode}
          displayFlicker={displayFlicker}
          displayShake={displayShake}
          displayOffset={displayOffset}
        >
          {showBar && (
            <div className="px-3 py-2 border-b border-zinc-800 bg-[#0a330a] z-10 flex-shrink-0 flex items-center justify-between gap-2">
              <p className="font-mono text-xs text-[#65ff63] uppercase">{barStatusText}</p>
              {!showLandingAttract && burnSelectionPhase === 'select' ? (
                <button
                  type="button"
                  onClick={() => setBurnSelectionPhase('confirm')}
                  disabled={selectedBurnTokens.length === 0}
                  className="font-mono text-xs uppercase border border-[#65ff63] text-[#65ff63] px-2 py-1 hover:bg-[#1a5f1a] transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                >
                  CONTINUE
                </button>
              ) : !showLandingAttract ? (
                <button
                  type="button"
                  onClick={() => {
                    if (burnedDisplayPhase === 'gone') {
                      resetToSelectMore()
                    } else {
                      setBurnSelectionPhase('select')
                    }
                  }}
                  className="font-mono text-xs uppercase border border-[#65ff63] text-[#65ff63] px-2 py-1 hover:bg-[#1a5f1a] transition-colors"
                >
                  &lt; BACK
                </button>
              ) : null}
            </div>
          )}
          <div
            className={`flex-grow flex items-center justify-center p-3 relative z-10 ${systemPowered && burnDisplayBooted ? 'bg-[#126d12]' : 'bg-[#0a290a]'
              }`}
          >
            <div
              className={`flex flex-col min-h-0 flex-1 w-full ${severeGlitchMode ? 'animate-screen-glitch glitch-effect-container' : ''}`}
            >
              {!systemPowered ? (
                <div className="text-[#0a290a]">OFF</div>
              ) : !burnDisplayBooted ? (
                <div className="text-[#65ff63] text-center p-4 font-mono text-xs flex flex-col items-center justify-center animate-fadeIn">
                  <div className={`mb-4 ${glitchClass} ${severeGlitchMode ? 'animate-rgb-split' : ''}`}>
                    <TypewriterText text="INITIALIZING BURN MODULE..." severeGlitch={severeGlitchMode} />
                  </div>
                  <div className="w-16 h-16 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin" />
                </div>
              ) : showAwaitingWallet ? (
                <div className="text-[#65ff63] text-center p-4 font-mono text-xs">
                  <span className={`${glitchClass} ${severeGlitchMode ? 'animate-rgb-split' : ''}`}>
                    <TypewriterText text="AWAITING WALLET CONNECTION" severeGlitch={severeGlitchMode} />
                  </span>
                  <div className="mt-4 w-12 h-12 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin mx-auto" />
                </div>
              ) : showLandingAttract ? (
                <LandingAttractDisplay
                  variant="burn"
                  phrase={attractPhrase}
                  severeGlitchMode={severeGlitchMode}
                  glitchClass={glitchClass}
                />
              ) : !showTokenSelect ? (
                <div className="text-[#65ff63] text-center p-4 font-mono text-xs">
                  <span className={`${glitchClass} ${severeGlitchMode ? 'animate-rgb-split' : ''}`}>
                    <TypewriterText text="AWAITING WALLET CONNECTION" severeGlitch={severeGlitchMode} />
                  </span>
                  <div className="mt-4 w-12 h-12 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin mx-auto" />
                </div>
              ) : burnedDisplayPhase === 'gone' ? (
                <div className="text-[#65ff63] text-center p-4 font-mono text-xs flex flex-col items-center justify-center">
                  <span className={`font-semibold ${glitchClass}`}>
                    <TypewriterText text="ITEM BURNED" severeGlitch={severeGlitchMode} />
                  </span>
                  <p className="mt-2 text-[#65ff63] opacity-90">AWAITING REDEEM</p>
                </div>
              ) : showPreview ? (
                <BurnConfirmCarousel
                  items={selectedBurnTokens}
                  isFragmenting={burnedDisplayPhase === 'fragmenting'}
                  severeGlitchMode={severeGlitchMode}
                  displayShake={displayShake}
                  displayOffset={displayOffset}
                />
              ) : (
                <BurnSelectionGrid
                  tokens={effectiveBurnTokens}
                  selectedItems={selectedBurnTokens}
                  burnAmount={burnAmount}
                  burnAmountByTokenId={burnAmountByTokenId}
                  severeGlitchMode={severeGlitchMode}
                  displayShake={displayShake}
                  displayOffset={displayOffset}
                  isTextGlitching={textGlitchEffect}
                  onToggle={toggleBurnToken}
                  onUpdateAmount={updateBurnTokenAmount}
                />
              )}
            </div>
          </div>
        </LcdDisplayPanel>

        <div className="flex flex-col items-center w-full mt-2 flex-shrink-0">
          <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-gradient-to-b from-zinc-400 to-zinc-700 z-10" />
            <motion.button
              type="button"
              className={`absolute inset-2 rounded-full flex items-center justify-center focus:outline-none z-20
              ${canBurn ? 'bg-red-500' : 'bg-red-800'}`}
              onClick={() => {
                if (burnSelectionPhase === 'select' && selectedBurnTokens.length > 0) {
                  addToDisplay('CONFIRM YOUR SELECTION FIRST')
                  return
                }
                handleBurnClick()
              }}
              whileTap={canBurn ? { scale: 0.92 } : {}}
              transition={{ type: 'spring', stiffness: 500, damping: 15 }}
              disabled={
                !systemPowered ||
                !isCampaignMode ||
                !isConnected ||
                selectedBurnTokens.length === 0 ||
                totalCreditsFromSelection < 1 ||
                !hasRewardAvailable
              }
              title={
                showLandingAttract
                  ? 'No campaign loaded'
                  : !hasRewardAvailable
                    ? 'No reward available'
                    : undefined
              }
            >
              <div className="absolute top-1/4 left-1/4 w-1/4 h-1/4 bg-white opacity-20 rounded-full" />
              <svg className="w-8 h-8 text-white opacity-90" viewBox="0 0 612 612" fill="none">
                <defs>
                  <linearGradient id="flameGradientCenter" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#FF4500" />
                    <stop offset="100%" stopColor="#FFA500" />
                  </linearGradient>
                </defs>
                <path
                  d="M216.02,611.195c5.978,3.178,12.284-3.704,8.624-9.4c-19.866-30.919-38.678-82.947-8.706-149.952c49.982-111.737,80.396-169.609,80.396-169.609s16.177,67.536,60.029,127.585c42.205,57.793,65.306,130.478,28.064,191.029c-3.495,5.683,2.668,12.388,8.607,9.349c46.1-23.582,97.806-70.885,103.64-165.017c2.151-28.764-1.075-69.034-17.206-119.851c-20.741-64.406-46.239-94.459-60.992-107.365c-4.413-3.861-11.276-0.439-10.914,5.413c4.299,69.494-21.845,87.129-36.726,47.386c-5.943-15.874-9.409-43.33-9.409-76.766c0-55.665-16.15-112.967-51.755-159.531c-9.259-12.109-20.093-23.424-32.523-33.073c-4.5-3.494-11.023,0.018-10.611,5.7c2.734,37.736,0.257,145.885-94.624,275.089c-86.029,119.851-52.693,211.896-40.864,236.826C153.666,566.767,185.212,594.814,216.02,611.195z"
                  fill="url(#flameGradientCenter)"
                  transform="scale(0.8) translate(60, 0)"
                />
              </svg>
            </motion.button>
          </div>
          <div className="flex justify-center w-full mt-2 text-xs text-zinc-400">
            <div className="flex flex-col items-center w-20">
              <span className="mt-1">BURN</span>
            </div>
          </div>
        </div>
        {/* DOS-style over-burn warning popup */}
        {showOverBurnWarning && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 rounded">
            <div className="bg-[#0a290a] border-2 border-[#65ff63] font-mono text-[#65ff63] text-xs p-4 w-[85%] max-w-xs">
              <p className="font-bold mb-2 border-b border-[#65ff63] pb-1">!! WARNING</p>
              <p className="mb-1">This burn earns {totalCreditsFromSelection} credit{totalCreditsFromSelection !== 1 ? 's' : ''},</p>
              <p className="mb-1">but you can only redeem</p>
              {redeemsRemaining <= rewardsRemaining ? (
                <p className="mb-3 font-bold">{redeemsRemaining} more time{redeemsRemaining !== 1 ? 's' : ''} on this wallet.</p>
              ) : (
                <p className="mb-3 font-bold">{rewardsRemaining} more reward{rewardsRemaining !== 1 ? 's' : ''} (global limit).</p>
              )}
              <p className="mb-4 opacity-70">Excess credits will be unusable.</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => { setShowOverBurnWarning(false); startProcess() }}
                  className="flex-1 border border-[#65ff63] py-1 hover:bg-[#1a5f1a] transition-colors"
                >
                  PROCEED
                </button>
                <button
                  type="button"
                  onClick={() => setShowOverBurnWarning(false)}
                  className="flex-1 border border-[#65ff63] py-1 hover:bg-[#1a5f1a] transition-colors"
                >
                  CANCEL
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  )
}
