"use client"

import React from 'react'
import { motion } from 'framer-motion'
import { TypewriterText } from './typewriter-text'
import { LcdDisplayPanel } from './lcd-display-panel'
import type { NFTToken } from '@/context/tezos-context'
import type { CampaignProps } from '@/lib/burn-redeem-types'
import type { SelectedBurnItem } from '@/hooks/use-burn-redeem-state'
import {
  normalizeRewardMediaUrl,
  FALLBACK_REWARD_IMAGE,
} from '@/lib/reward-media-url'

interface RedeemPanelProps {
  systemPowered: boolean
  redeemDisplayBooted: boolean
  severeGlitchMode: boolean
  displayFlicker: boolean
  displayShake: boolean
  displayOffset: boolean
  textGlitchEffect: boolean
  selectedBurnTokens: SelectedBurnItem[]
  effectiveRedeemTokens: NFTToken[]
  isCampaignMode: boolean
  campaign: CampaignProps | null
  creditsPerRedeem: number
  simulationScheme: unknown
  isConnected: boolean
  hasRedeemCredits: boolean
  canRedeem: boolean
  redeemStatus: string
  redeemCount: number
  setRedeemCount: (n: number) => void
  maxRedeemable: number
  redeemsRemaining: number
  applyTextGlitch: (text: string) => string
  doRedeem: () => void
  isCollapsed?: boolean
}

export function RedeemPanel({
  systemPowered,
  redeemDisplayBooted,
  severeGlitchMode,
  isCollapsed,
  displayFlicker,
  displayShake,
  displayOffset,
  textGlitchEffect,
  selectedBurnTokens: _selectedBurnTokens,
  effectiveRedeemTokens,
  isCampaignMode,
  campaign,
  creditsPerRedeem,
  simulationScheme,
  isConnected,
  hasRedeemCredits,
  canRedeem,
  redeemStatus,
  redeemCount,
  setRedeemCount,
  maxRedeemable,
  redeemsRemaining,
  applyTextGlitch,
  doRedeem,
}: RedeemPanelProps) {
  const glitchClass = severeGlitchMode ? 'animate-glitch-severe' : textGlitchEffect ? 'animate-glitch' : ''
  const isReady = isCampaignMode || !!simulationScheme || isConnected
  const limitReached = isCampaignMode && redeemsRemaining === 0

  const perAddressMax = campaign?.campaignData.per_address_max ?? 0
  const userRedeemsCount = campaign?.userRedeems ?? 0
  const rewardBalance = campaign?.campaignData.reward_balance ?? 0
  const redeemFeeTez =
    isCampaignMode && campaign
      ? (campaign.campaignData.redeem_fee ?? 0) / 1_000_000
      : null

  const showRewardPreview = effectiveRedeemTokens.length > 0
  /** Campaign mode: dim preview until user has enough credits or redeem is blocked (limit / sold out). */
  const redeemPreviewLocked =
    isCampaignMode &&
    (!hasRedeemCredits ||
      limitReached ||
      rewardBalance <= 0)

  const creditsCost = redeemCount * creditsPerRedeem
  const creditsNeeded = campaign
    ? Math.max(0, creditsCost - (campaign.redeemCredits ?? 0))
    : 0

  const rewardToken = effectiveRedeemTokens[0]
  const rewardMediaSrc = rewardToken
    ? normalizeRewardMediaUrl(rewardToken.image)
    : ''
  const rewardMediaKey = rewardToken ? `${rewardToken.id}-${rewardMediaSrc}` : ''

  const [rewardMediaLoaded, setRewardMediaLoaded] = React.useState(false)

  React.useEffect(() => {
    setRewardMediaLoaded(false)
  }, [rewardMediaKey])

  // Status bar: credits + per_address_max info

  const creditStatusText = isCampaignMode && campaign
    ? `CREDITS: ${campaign.redeemCredits ?? 0} │ USE: ${creditsCost}`
    : null
  const limitStatusText = isCampaignMode && campaign
    ? (perAddressMax > 0 ? `DONE: ${userRedeemsCount} / ${perAddressMax}` : 'NO LIMIT')
    : null

  const title = (
    <div className="text-xs text-[#6bd865] flex justify-between items-center gap-2">
      <span className={`font-bold tracking-widest ${!systemPowered ? 'opacity-0' : ''} ${glitchClass}`}>
        {systemPowered && redeemDisplayBooted ? (
          <TypewriterText
            text="REDEEM_TOKEN"
            glitched={severeGlitchMode || textGlitchEffect}
            applyGlitch={applyTextGlitch}
            speed="fast"
          />
        ) : null}
      </span>
      <div className="flex items-center gap-2 ml-auto">
        {systemPowered && redeemDisplayBooted && isCampaignMode && rewardBalance > 0 && (
          <span className="text-[10px] font-mono text-amber-400 border border-amber-700 px-1">
            {rewardBalance} LEFT
          </span>
        )}
        <span
          className={`h-2 w-2 rounded-full flex-shrink-0 ${systemPowered ? 'bg-green-400 animate-pulse' : 'bg-red-500'} ${severeGlitchMode ? 'animate-pulse' : ''}`}
        />
      </div>
    </div>
  )

  return (
    <motion.div
      animate={{
        rotate: isCollapsed ? -7.5 : 0,
      }}
      transition={{
        duration: 0.5,
        ease: [0.55, 0, 1, 0.45],
      }}
      style={{ transformOrigin: 'bottom right' }}
      className="h-[75vh] w-[52vh] flex-shrink-0 relative z-10"
    >
      <div className={`absolute inset-0 bg-zinc-800 rounded-lg border-2 border-zinc-600 p-2 sm:p-3 shadow-xl flex flex-col ${severeGlitchMode ? 'animate-intense-shake' : ''}`}>
        <div className="absolute top-3 left-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500" />
        <div className="absolute top-3 right-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500" />
        <div className="absolute bottom-3 left-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500" />
        <div className="absolute bottom-3 right-3 w-4 h-4 bg-zinc-600 rounded-full border-2 border-zinc-500" />

        <LcdDisplayPanel
          title={title}
          booted={redeemDisplayBooted}
          systemPowered={systemPowered}
          severeGlitchMode={severeGlitchMode}
          displayFlicker={displayFlicker}
          displayShake={displayShake}
          displayOffset={displayOffset}
        >
          {/* Status bar — credits + limit */}
          {systemPowered && redeemDisplayBooted && isCampaignMode && (
            <div className="px-3 py-2 border-b border-zinc-800 bg-[#0a330a] z-10 flex-shrink-0">
              <div
                className={`${severeGlitchMode ? 'animate-screen-glitch glitch-effect-container' : ''} ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''}`}
              >
                <div
                  className={`font-mono text-xs ${systemPowered ? 'text-[#65ff63]' : 'text-[#2a5f2a]'} ${glitchClass} flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1`}
                >
                  <div className="flex flex-wrap items-center gap-3 min-w-0">
                    {creditStatusText && <span>{creditStatusText}</span>}
                    {creditStatusText && limitStatusText && <span className="opacity-40">│</span>}
                    {limitStatusText && (
                      <span className={limitReached ? 'text-red-400' : ''}>
                        {limitReached ? 'LIMIT REACHED' : limitStatusText}
                      </span>
                    )}
                  </div>
                  {redeemFeeTez != null && (
                    <span
                      className="ml-auto shrink-0 tabular-nums text-amber-400"
                      title="Tez sent with redeem (per redeem)"
                    >
                      FEE: {redeemFeeTez.toFixed(2)} tez
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
          <div
            className={`flex-grow flex flex-col items-center justify-center p-3 relative z-10 ${systemPowered && redeemDisplayBooted ? 'bg-[#126d12]' : 'bg-[#0a290a]'
              }`}
          >
            <div className={severeGlitchMode ? 'animate-screen-glitch glitch-effect-container' : ''}>
              {!systemPowered ? (
                <div className="text-[#0a290a]">OFF</div>
              ) : !redeemDisplayBooted ? (
                <div className="text-[#65ff63] text-center p-4 font-mono text-xs flex flex-col items-center justify-center animate-fadeIn">
                  <div className={`mb-4 ${glitchClass} ${severeGlitchMode ? 'animate-rgb-split' : ''}`}>
                    <TypewriterText
                      text="INITIALIZING REDEEM MODULE..."
                      glitched={severeGlitchMode || textGlitchEffect}
                      applyGlitch={applyTextGlitch}
                    />
                  </div>
                  <div className="w-16 h-16 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin" />
                </div>
              ) : !isReady ? (
                <div className="text-[#65ff63] text-center font-mono text-xs">
                  <span className={glitchClass}>
                    <TypewriterText
                      text="AWAITING WALLET CONNECTION"
                      glitched={severeGlitchMode || textGlitchEffect}
                      applyGlitch={applyTextGlitch}
                    />
                  </span>
                  <div className="mt-4 w-12 h-12 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin mx-auto" />
                </div>
              ) : !showRewardPreview ? (
                <div className="text-[#65ff63] text-center p-4 font-mono text-xs">
                  <span className={glitchClass}>
                    <TypewriterText
                      text="NO TOKEN AVAILABLE FOR REDEEM"
                      glitched={severeGlitchMode || textGlitchEffect}
                      applyGlitch={applyTextGlitch}
                    />
                  </span>
                </div>
              ) : (
                /* Reward preview: intrinsic aspect ratio from asset; max bounds avoid overflow */
                <div
                  className={`w-full flex flex-col items-center gap-2 animate-fadeIn transition-[filter,opacity] duration-300 ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''} ${severeGlitchMode ? 'animate-distortion-wave' : ''}`}
                >
                  <div
                    className={`relative inline-flex max-w-full mx-auto rounded overflow-hidden transition-[filter,opacity] duration-300 ${
                      redeemPreviewLocked ? 'grayscale opacity-[0.72]' : ''
                    } ${!rewardMediaLoaded ? 'min-h-[min(22vh,160px)] min-w-[96px] bg-[#0c3d0c]/80' : ''}`}
                  >
                    {/* Avoid animate-screen-glitch / severe overlays here — they draw a full-height vertical line and distort artwork during burn */}
                    <img
                      key={rewardMediaKey}
                      src={rewardMediaSrc}
                      alt=""
                      className={`relative z-[1] block max-h-[min(28vh,200px)] max-w-[min(28vh,200px)] w-auto h-auto rounded object-contain ${
                        rewardMediaLoaded ? 'opacity-100' : 'opacity-0'
                      }`}
                      loading="lazy"
                      decoding="async"
                      onLoad={() => setRewardMediaLoaded(true)}
                      onError={(e) => {
                        const el = e.currentTarget
                        const src = el.currentSrc || el.src
                        const match = src.match(/\/ipfs\/(.+)$/)
                        // Single alternate-gateway attempt (avoid ping-pong if both fail)
                        if (el.dataset.ipfsGatewayRetry !== '1' && match?.[1]) {
                          const hash = decodeURIComponent(match[1])
                          el.dataset.ipfsGatewayRetry = '1'
                          setRewardMediaLoaded(false)
                          if (src.includes('cloudflare-ipfs.com')) {
                            el.src = `https://ipfs.io/ipfs/${hash}`
                            return
                          }
                          if (src.includes('ipfs.io')) {
                            el.src = `https://cloudflare-ipfs.com/ipfs/${hash}`
                            return
                          }
                        }
                        if (!src.includes('placekitten.com')) {
                          setRewardMediaLoaded(false)
                          el.src = FALLBACK_REWARD_IMAGE
                          return
                        }
                        setRewardMediaLoaded(true)
                      }}
                    />
                    <div className="pointer-events-none absolute inset-0 z-[2] rounded bg-[#126d12]/15" />
                    <div className="pointer-events-none absolute inset-0 z-[2] bg-[linear-gradient(rgba(0,20,0,0.1)_1px,transparent_1px)] bg-[length:2px_2px]" />
                    {redeemPreviewLocked && (
                      <div
                        className="pointer-events-none absolute inset-0 z-[3] rounded bg-black/40"
                        aria-hidden
                      />
                    )}
                    {isCampaignMode && redeemPreviewLocked && limitReached && (
                      <p className="absolute bottom-2 left-1 right-1 z-[4] text-center text-[10px] font-mono text-red-300 bg-black/55 rounded px-1 py-1 leading-tight">
                        Redeem limit reached for this wallet
                      </p>
                    )}
                  </div>

                  <div className="w-full flex-shrink-0 pt-1 flex flex-col items-center gap-1">
                    {isCampaignMode && redeemPreviewLocked && !limitReached && rewardBalance > 0 && creditsNeeded > 0 && (
                      <p className="text-zinc-400 text-[10px] font-mono text-center leading-snug px-1">
                        Earn credits in Burn — {creditsNeeded} more needed
                      </p>
                    )}
                    {isCampaignMode && redeemPreviewLocked && rewardBalance <= 0 && (
                      <p className="text-red-400/95 text-[10px] font-mono text-center px-1">
                        Rewards sold out
                      </p>
                    )}
                    <p className={`${redeemPreviewLocked ? 'text-zinc-400' : 'text-[#65ff63]'} text-[10px] font-mono truncate w-full text-center ${glitchClass}`}>
                      {rewardToken.name}
                      {(creditsPerRedeem > 1 || redeemCount > 1) && (
                        <span className="opacity-60 ml-1">· {creditsCost} CR</span>
                      )}
                    </p>

                    {maxRedeemable > 1 && canRedeem && (
                      <div className="flex items-center gap-2 font-mono text-xs mt-1">
                        <button
                          type="button"
                          onClick={() => setRedeemCount(Math.max(1, redeemCount - 1))}
                          disabled={redeemCount <= 1 || redeemStatus === 'redeeming'}
                          className="w-6 h-6 flex items-center justify-center border border-[#65ff63] text-[#65ff63] hover:bg-[#1a5f1a] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        >
                          −
                        </button>
                        <span className="w-6 text-center text-[#65ff63] font-bold">{redeemCount}</span>
                        <button
                          type="button"
                          onClick={() => setRedeemCount(Math.min(maxRedeemable, redeemCount + 1))}
                          disabled={redeemCount >= maxRedeemable || redeemStatus === 'redeeming'}
                          className="w-6 h-6 flex items-center justify-center border border-[#65ff63] text-[#65ff63] hover:bg-[#1a5f1a] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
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
              ${canRedeem ? 'bg-green-500' : 'bg-green-800'}`}
              onClick={doRedeem}
              whileTap={canRedeem ? { scale: 0.92 } : {}}
              transition={{ type: 'spring', stiffness: 500, damping: 15 }}
              disabled={!canRedeem || redeemStatus === 'redeeming'}
            >
              <div className="absolute top-1/4 left-1/4 w-1/4 h-1/4 bg-white opacity-20 rounded-full" />
              <svg className="w-8 h-8 text-white opacity-90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7"
                />
              </svg>
            </motion.button>
          </div>
          <div className="flex justify-center w-full mt-2 text-xs text-zinc-400">
            <div className="flex flex-col items-center w-20">
              <span className="mt-1">REDEEM</span>
            </div>
          </div>
        </div>
        <div className="absolute left-[-8px] top-1/2 transform -translate-y-1/2 w-6 h-10 bg-zinc-700 border-2 border-zinc-600 rounded-l flex items-center justify-center">
          <div className="w-4 h-4 bg-yellow-500 rounded-full animate-pulse opacity-60" />
        </div>
      </div>
    </motion.div>
  )
}
