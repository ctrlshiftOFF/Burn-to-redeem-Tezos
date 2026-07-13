"use client"

import React from 'react'
import { motion } from 'framer-motion'
import { MediaImage } from '@/components/ui/media-image'
import { TypewriterText } from './typewriter-text'
import { LcdDisplayPanel } from './lcd-display-panel'
import { applyTextGlitch as applyLetterGlitch } from '@/lib/glitch-utils'
import { useIdleGlitchPulse } from '@/hooks/use-idle-glitch-pulse'
import { useAttractPhrase } from '@/hooks/use-attract-phrase'
import { BURN_ATTRACT_PHRASES } from './landing-attract'
import { LandingAttractDisplay } from './landing-attract-display'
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
  }, [redeemsRemaining, rewardsRemaining, totalCreditsFromSelection, startProcess])

  const glitchClass = severeGlitchMode ? 'animate-glitch-severe' : textGlitchEffect ? 'animate-glitch' : ''
  const canBurn = systemPowered && isCampaignMode && isConnected && totalCreditsFromSelection >= 1 && burnSelectionPhase === 'confirm' && hasRewardAvailable
  const showLandingAttract = systemPowered && burnDisplayBooted && isConnected && !isCampaignMode
  const showAwaitingWallet = systemPowered && burnDisplayBooted && !isConnected
  const attractPhrase = useAttractPhrase(BURN_ATTRACT_PHRASES, showLandingAttract)
  const showBar = systemPowered && burnDisplayBooted
  const showPreview = burnSelectionPhase === 'confirm' && selectedBurnTokens.length > 0

  const title = (
    <div className="text-xs text-[#6bd865] flex justify-between items-center">
      <span className={`font-bold tracking-widest ${!systemPowered ? 'opacity-0' : ''} ${glitchClass}`}>
        {systemPowered && burnDisplayBooted ? (
          <TypewriterText text="BURN_SELECTION" severeGlitch={severeGlitchMode} speed="fast" />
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
    ? 'MODULE: STANDBY'
    : selectedBurnTokens.length === 0
      ? 'SELECT TOKENS'
      : selectedBurnTokens.length === 1 && selectedBurnTokens[0].amount === 1
        ? `TOKEN #${selectedBurnTokens[0].token.id} ${totalCreditsFromSelection} CREDITS`
        : hasMultipleEditions
          ? `${selectedBurnTokens.length} TOKENS (${totalEditions} EDITIONS) ${totalCreditsFromSelection} CREDITS`
          : `${selectedBurnTokens.length} TOKENS SELECTED ${totalCreditsFromSelection} CREDITS`

  const burnPreviewTitle =
    selectedBurnTokens.length === 1 && selectedBurnTokens[0].amount === 1
      ? `TOKEN #${selectedBurnTokens[0].token.id}`
      : hasMultipleEditions
        ? `${selectedBurnTokens.length} TOKENS (${totalEditions} EDITIONS)`
        : `${selectedBurnTokens.length} TOKENS SELECTED`

  const idleGlitchPreviewTitle = useIdleGlitchPulse(
    Boolean(showPreview && burnedDisplayPhase !== 'fragmenting')
  )

  const burnPreviewTitleRendered =
    severeGlitchMode || idleGlitchPreviewTitle
      ? applyLetterGlitch(burnPreviewTitle, {
          severe: severeGlitchMode,
          textGlitch: idleGlitchPreviewTitle && !severeGlitchMode,
        })
      : burnPreviewTitle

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
                <div
                  className={`flex w-full flex-col items-center justify-center gap-2 min-h-0 flex-1 ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''} ${severeGlitchMode ? 'animate-distortion-wave' : ''}`}
                >
                  {burnedDisplayPhase !== 'fragmenting' && (
                    <p
                      className={`text-[#65ff63] font-mono text-xs text-center px-2 max-w-full break-words ${severeGlitchMode || idleGlitchPreviewTitle ? 'animate-glitch' : ''}`}
                    >
                      {burnPreviewTitleRendered}
                    </p>
                  )}
                  <div
                    className={`aspect-square max-w-[min(34vh,260px)] max-h-[min(34vh,260px)] w-full mx-auto relative flex-shrink-0 ${burnedDisplayPhase === 'fragmenting' ? 'animate-fragment-out' : ''}`}
                  >
                  <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
                    <div className={`relative w-full h-full ${severeGlitchMode ? 'animate-glitch' : ''}`}>
                      {selectedBurnTokens.map((item, index) => (
                        <div
                          key={`${item.token.id}-${index}`}
                          className="absolute inset-0 flex items-center justify-center"
                          style={{
                            transform: `translate(${index * 6}px, ${-index * 6}px)`,
                            zIndex: index,
                          }}
                        >
                          <div className="relative h-full w-full min-h-0 min-w-0">
                            <MediaImage
                              candidates={item.token.imageCandidates ?? [item.token.image]}
                              alt={`NFT #${item.token.id}`}
                              className={`absolute inset-0 h-full w-full rounded object-contain mix-blend-screen ${severeGlitchMode ? 'animate-screen-glitch' : ''}`}
                            />
                            {item.amount > 1 && (
                              <div className="absolute top-1 right-1 bg-[#0a290a] border border-[#65ff63] text-[#65ff63] font-mono text-[10px] px-1.5 py-0.5 rounded z-10">
                                x{item.amount}
                              </div>
                            )}
                            <div className="absolute inset-0 bg-[#65ff63] opacity-30 mix-blend-color" />
                            <div className="absolute inset-0 bg-[linear-gradient(rgba(0,20,0,0.1)_1px,transparent_1px)] bg-[length:2px_2px]" />
                          </div>
                        </div>
                      ))}
                      {burnedDisplayPhase === 'fragmenting' &&
                        [...Array(12)].map((_, i) => {
                          const angle = (i / 12) * 2 * Math.PI
                          const px = `${Math.cos(angle) * 120}px`
                          const py = `${Math.sin(angle) * 120}px`
                          return (
                            <div
                              key={i}
                              className="absolute w-3 h-3 rounded-sm bg-[#65ff63] opacity-80 mix-blend-screen"
                              style={{
                                left: '50%',
                                top: '50%',
                                marginLeft: -6,
                                marginTop: -6,
                                animation: 'particleFly 1.5s ease-out forwards',
                                ['--px' as string]: px,
                                ['--py' as string]: py,
                                animationDelay: `${i * 0.05}s`,
                              }}
                            />
                          )
                        })}
                      {severeGlitchMode && (
                        <>
                          <div className="absolute inset-0 bg-[#ff0000] opacity-5 mix-blend-overlay" />
                          <div className="absolute inset-0 left-[2px] bg-[#00ff00] opacity-5 mix-blend-overlay" />
                          <div className="absolute inset-0 left-[-2px] bg-[#0000ff] opacity-5 mix-blend-overlay" />
                          <div className="absolute inset-0 left-0 top-[25%] h-[3px] w-full bg-[#65ff63] bg-opacity-20 animate-glitchLine" />
                          <div className="absolute inset-0 left-0 top-[75%] h-[2px] w-full bg-[#ff2222] bg-opacity-20 animate-glitchLine" />
                          <div className="absolute inset-0 top-0 left-[20%] h-full w-[1px] bg-[#ffffff] bg-opacity-30 animate-glitchVertical" />
                        </>
                      )}
                    </div>
                  </div>
                  </div>
                </div>
              ) : (
                <div
                  className={`flex flex-col gap-1 overflow-y-auto min-h-0 flex-1 p-2 scrollbar-hidden ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''} ${severeGlitchMode ? 'animate-distortion-wave' : ''}`}
                >
                  {effectiveBurnTokens.length === 0 ? (
                    <p className="text-[#65ff63] font-mono text-xs text-center py-4">NO TOKENS AVAILABLE</p>
                  ) : (
                    effectiveBurnTokens.map(token => {
                      const selectedItem = selectedBurnTokens.find(item => item.token.id === token.id)
                      const isSelected = !!selectedItem
                      const maxQty = token.quantity ?? 1
                      return (
                        <button
                          key={token.id}
                          type="button"
                          onClick={() => toggleBurnToken(token)}
                          className={`flex items-center gap-2 p-2 w-full text-left font-mono text-xs rounded-none border transition-colors min-h-[52px] ${isSelected
                            ? 'border-[#65ff63] bg-[#1a5f1a] text-[#65ff63]'
                            : 'border-[#1a8f1a]/40 bg-[#0a290a]/80 text-[#65ff63] hover:bg-[#14532d] hover:border-[#65ff63]/60'
                            } ${glitchClass} ${severeGlitchMode ? 'animate-rgb-split' : ''}`}
                        >
                          <div className="relative w-12 h-12 flex-shrink-0 overflow-hidden">
                            <MediaImage
                              candidates={token.imageCandidates ?? [token.image]}
                              alt={token.name}
                              className="absolute inset-0 h-full w-full rounded object-contain mix-blend-screen"
                            />
                            <div className="absolute inset-0 bg-[#65ff63] opacity-30 mix-blend-color" />
                            <div className="absolute inset-0 bg-[linear-gradient(rgba(0,20,0,0.1)_1px,transparent_1px)] bg-[length:2px_2px]" />
                          </div>
                          <div className="min-w-0 flex-1 flex flex-col gap-0.5 overflow-hidden">
                            <p className="truncate font-medium text-xs">{token.name}</p>
                            <p className="text-[10px] text-[#2d7a2d] truncate">
                              #{token.id}
                              {token.quantity != null && token.quantity > 1 && ` · x${token.quantity}`}
                              {token.collectionName && ` · ${token.collectionName}`}
                            </p>
                          </div>
                          {token.quantity != null && token.quantity > 1 && isSelected && (
                            <div onClick={e => e.stopPropagation()} className="flex-shrink-0">
                              <input
                                type="number"
                                min={burnAmountByTokenId[token.id] ?? burnAmount ?? 1}
                                max={maxQty}
                                value={selectedItem.amount}
                                onChange={e => {
                                  const v = parseInt(e.target.value, 10)
                                  if (!Number.isNaN(v)) updateBurnTokenAmount(token.id, v)
                                }}
                                className="w-12 bg-[#0a290a] border border-[#65ff63] text-[#65ff63] font-mono text-xs px-1 py-0.5 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                            </div>
                          )}
                        </button>
                      )
                    })
                  )}
                </div>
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
        <div className="absolute left-[-8px] top-1/2 transform -translate-y-1/2 w-6 h-10 bg-zinc-700 border-2 border-zinc-600 rounded-l flex items-center justify-center">
          <div className="w-4 h-4 bg-yellow-500 rounded-full animate-pulse opacity-60" />
        </div>
      </div>
    </motion.div>
  )
}
