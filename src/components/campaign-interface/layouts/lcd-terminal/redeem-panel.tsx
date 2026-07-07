"use client"

import React from 'react'
import { motion } from 'framer-motion'
import { TypewriterText } from './typewriter-text'
import { LcdDisplayPanel } from './lcd-display-panel'
import { formatTezFromMutez } from '@/lib/format-tez'
import type { NFTToken } from '@/context/tezos-context'
import type { CampaignProps } from '@/lib/burn-redeem-types'
import type { SelectedBurnItem } from '@/hooks/use-burn-redeem-state'
import {
  normalizeRewardMediaUrl,
  FALLBACK_REWARD_IMAGE,
} from '@/lib/reward-media-url'
import { applyTextGlitch as applyLetterGlitch } from '@/lib/glitch-utils'
import { useIdleGlitchPulse } from '@/hooks/use-idle-glitch-pulse'
import { useAttractPhrase } from '@/hooks/use-attract-phrase'
import { REDEEM_ATTRACT_PHRASES } from './landing-attract'
import { LandingAttractDisplay } from './landing-attract-display'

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
  isConnected: boolean
  hasRedeemCredits: boolean
  canRedeem: boolean
  redeemStatus: string
  redeemCount: number
  redeemsRemaining: number
  maxRedeemable: number
  doRedeem: () => void
  requestBatchPrompt: () => void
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
  isConnected,
  hasRedeemCredits,
  canRedeem,
  redeemStatus,
  redeemCount,
  redeemsRemaining,
  maxRedeemable,
  doRedeem,
  requestBatchPrompt,
}: RedeemPanelProps) {
  const glitchClass = severeGlitchMode ? 'animate-glitch-severe' : textGlitchEffect ? 'animate-glitch' : ''
  const showLandingAttract = systemPowered && redeemDisplayBooted && isConnected && !isCampaignMode
  const showAwaitingWallet = systemPowered && redeemDisplayBooted && !isConnected
  const attractPhrase = useAttractPhrase(REDEEM_ATTRACT_PHRASES, showLandingAttract, 1)
  // Batch only helps for 2+ redeems; mirrors canUseBatch in terminal-commands.
  const canBatch = maxRedeemable >= 2
  const showRedeemMainContent =
    systemPowered &&
    redeemDisplayBooted &&
    isCampaignMode &&
    isConnected
  const limitReached = isCampaignMode && redeemsRemaining === 0

  const rewardBalance = campaign?.campaignData.reward_balance ?? 0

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

  const redeemFeeMutez =
    isCampaignMode && campaign?.campaignData
      ? (campaign.campaignData.redeem_fee ?? 0)
      : 0

  const idleGlitchRedeemTitle = useIdleGlitchPulse(
    Boolean(showRewardPreview && showRedeemMainContent && redeemDisplayBooted && systemPowered),
  )

  const rewardToken = effectiveRedeemTokens[0]
  const rewardMediaSrc = rewardToken
    ? normalizeRewardMediaUrl(rewardToken.image)
    : ''
  const rewardMediaKey = rewardToken ? `${rewardToken.id}-${rewardMediaSrc}` : ''

  const redeemTitleRendered =
    severeGlitchMode || idleGlitchRedeemTitle
      ? applyLetterGlitch(rewardToken?.name ?? '', {
          severe: severeGlitchMode,
          textGlitch: idleGlitchRedeemTitle && !severeGlitchMode,
        })
      : (rewardToken?.name ?? '')

  const [rewardMediaLoaded, setRewardMediaLoaded] = React.useState(false)

  React.useEffect(() => {
    setRewardMediaLoaded(false)
  }, [rewardMediaKey])

  /** Same visibility rule as Burn panel `showBar` — keeps stats strip height aligned with burn. */
  const showRedeemBar = systemPowered && redeemDisplayBooted

  const title = (
    <div className="text-xs text-[#6bd865] flex justify-between items-center gap-2">
      <span className={`font-bold tracking-widest ${!systemPowered ? 'opacity-0' : ''} ${glitchClass}`}>
        {systemPowered && redeemDisplayBooted ? (
          <TypewriterText text="REDEEM_TOKEN" severeGlitch={severeGlitchMode} speed="fast" />
        ) : null}
      </span>
      <div className="flex items-center gap-2 ml-auto">
        {systemPowered && redeemDisplayBooted && showRedeemMainContent && isCampaignMode && rewardBalance > 0 && (
          <span className="text-xs font-mono leading-tight text-amber-400 border border-amber-700 px-1.5 py-0.5 uppercase">
            {rewardBalance} LEFT
          </span>
        )}
        <span
          className={`h-2 w-2 rounded-full flex-shrink-0 ${
            systemPowered
              ? 'bg-[#39ff14] shadow-[0_0_6px_rgba(57,255,20,0.9)]'
              : 'bg-red-500'
          }`}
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
          {showRedeemBar && (
            <div className="px-3 py-2 border-b border-zinc-800 bg-[#0a330a] z-10 flex-shrink-0 flex items-center min-h-[2.25rem]">
              {showAwaitingWallet ? (
                <p className="font-mono text-xs text-[#65ff63] leading-snug w-full min-w-0 uppercase">
                  AWAITING WALLET
                </p>
              ) : showLandingAttract ? (
                <p className="font-mono text-xs text-[#65ff63] leading-snug w-full min-w-0 uppercase">
                  DISPENSER: STANDBY
                </p>
              ) : isCampaignMode && campaign ? (
                <>
                  <span className="font-mono text-xs text-[#65ff63] shrink-0 uppercase">
                    CREDITS {campaign.redeemCredits ?? 0}
                  </span>
                  <span className="flex-1 min-w-[8px]" aria-hidden />
                  <span className="font-mono text-xs text-[#65ff63] shrink-0 uppercase tabular-nums">
                    {redeemFeeMutez > 0
                      ? `FEE ${formatTezFromMutez(redeemFeeMutez)} TEZ`
                      : 'NO FEE'}
                  </span>
                  <button
                    type="button"
                    onClick={requestBatchPrompt}
                    disabled={!canBatch}
                    title={canBatch ? 'Set redeem batch size' : 'Need at least 2 credits to batch'}
                    className="ml-2 font-mono text-xs uppercase border border-[#65ff63] text-[#65ff63] px-2 py-1 transition-colors enabled:hover:bg-[#1a5f1a] disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    BATCH
                  </button>
                </>
              ) : null}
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
                    <TypewriterText text="INITIALIZING REDEEM MODULE..." severeGlitch={severeGlitchMode} />
                  </div>
                  <div className="w-16 h-16 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin" />
                </div>
              ) : showAwaitingWallet ? (
                <div className="text-[#65ff63] text-center font-mono text-xs">
                  <span className={glitchClass}>
                    <TypewriterText text="AWAITING WALLET CONNECTION" severeGlitch={severeGlitchMode} />
                  </span>
                  <div className="mt-4 w-12 h-12 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin mx-auto" />
                </div>
              ) : showLandingAttract ? (
                <LandingAttractDisplay
                  variant="redeem"
                  phrase={attractPhrase}
                  severeGlitchMode={severeGlitchMode}
                  glitchClass={glitchClass}
                />
              ) : redeemStatus === 'redeeming' ? (
                <div className="text-[#65ff63] text-center p-4 font-mono text-xs flex flex-col items-center justify-center">
                  <span className={`${glitchClass} ${severeGlitchMode ? 'animate-rgb-split' : ''}`}>
                    <TypewriterText
                      text="AWAITING WALLET CONFIRMATION"
                      severeGlitch={severeGlitchMode}
                    />
                  </span>
                  <p className="mt-2 text-[10px] text-[#65ff63]/85 uppercase tracking-wide">Signing redeem</p>
                  <div className="mt-4 w-12 h-12 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin mx-auto" />
                </div>
              ) : !showRedeemMainContent ? (
                <div className="text-[#65ff63] text-center font-mono text-xs">
                  <span className={glitchClass}>
                    <TypewriterText text="AWAITING WALLET CONNECTION" severeGlitch={severeGlitchMode} />
                  </span>
                  <div className="mt-4 w-12 h-12 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin mx-auto" />
                </div>
              ) : !showRewardPreview ? (
                <div className="text-[#65ff63] text-center p-4 font-mono text-xs">
                  <span className={glitchClass}>
                    <TypewriterText
                      text="NO TOKEN AVAILABLE FOR REDEEM"
                      severeGlitch={severeGlitchMode}
                    />
                  </span>
                </div>
              ) : (
                /* Reward preview: title above artwork; intrinsic aspect ratio from asset */
                <div
                  className={`w-full flex flex-col items-center gap-2 animate-fadeIn transition-[filter,opacity] duration-300 ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''} ${severeGlitchMode ? 'animate-distortion-wave' : ''}`}
                >
                  <p
                    className={`text-[10px] font-mono text-center px-2 max-w-full break-words ${redeemPreviewLocked ? 'text-zinc-400' : 'text-[#65ff63]'} ${severeGlitchMode || idleGlitchRedeemTitle ? 'animate-glitch' : ''}`}
                  >
                    {redeemTitleRendered}
                  </p>
                  <div
                    className={`relative inline-flex max-w-full mx-auto rounded overflow-hidden transition-[filter,opacity] duration-300 ${
                      redeemPreviewLocked ? 'grayscale opacity-[0.72]' : ''
                    } ${!rewardMediaLoaded ? 'min-h-[min(26vh,200px)] min-w-[112px] bg-[#0c3d0c]/80' : ''}`}
                  >
                    {/* Avoid animate-screen-glitch / severe overlays here — they draw a full-height vertical line and distort artwork during burn */}
                    <img
                      key={rewardMediaKey}
                      src={rewardMediaSrc}
                      alt=""
                      className={`relative z-[1] block max-h-[min(34vh,260px)] max-w-[min(34vh,260px)] w-auto h-auto rounded object-contain ${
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
                    {redeemCount > 1 && (
                      <div className="pointer-events-none absolute top-1 right-1 z-[5] bg-[#0a290a] border border-[#65ff63] text-[#65ff63] font-mono text-[10px] px-1.5 py-0.5 rounded">
                        x{redeemCount}
                      </div>
                    )}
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
              title={showLandingAttract ? 'No campaign loaded' : undefined}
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
