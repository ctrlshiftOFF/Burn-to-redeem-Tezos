"use client"

import React from 'react'
import Image from 'next/image'
import { motion } from 'framer-motion'
import { TypewriterText } from './typewriter-text'
import { LcdDisplayPanel } from './lcd-display-panel'
import type { NFTToken } from '@/context/tezos-context'
import type { CampaignProps } from '@/lib/burn-redeem-types'
import type { SelectedBurnItem } from '@/hooks/use-burn-redeem-state'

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
  applyTextGlitch: (text: string) => string
  doRedeem: () => void
}

export function RedeemPanel({
  systemPowered,
  redeemDisplayBooted,
  severeGlitchMode,
  displayFlicker,
  displayShake,
  displayOffset,
  textGlitchEffect,
  selectedBurnTokens,
  effectiveRedeemTokens,
  isCampaignMode,
  campaign,
  creditsPerRedeem,
  simulationScheme,
  isConnected,
  hasRedeemCredits,
  canRedeem,
  redeemStatus,
  applyTextGlitch,
  doRedeem,
}: RedeemPanelProps) {
  const glitchClass = severeGlitchMode ? 'animate-glitch-severe' : textGlitchEffect ? 'animate-glitch' : ''
  const isReady = isCampaignMode || !!simulationScheme || isConnected
  const showRedeemContent = (selectedBurnTokens.length > 0 || (isCampaignMode && hasRedeemCredits)) && effectiveRedeemTokens.length > 0

  const title = (
    <div className="text-xs text-[#6bd865] flex justify-between items-center">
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
      <span
        className={`h-2 w-2 rounded-full ${systemPowered ? 'bg-green-400 animate-pulse' : 'bg-red-500'} ${severeGlitchMode ? 'animate-pulse' : ''}`}
      />
    </div>
  )

  return (
    <div className="h-[90%] aspect-[16/16] min-w-0 bg-zinc-800 rounded-lg border-2 border-zinc-600 p-2 sm:p-3 relative z-10 transform -skew-x-0 shadow-xl flex flex-col">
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
        {systemPowered && redeemDisplayBooted && (
          <div className="px-3 py-2 border-b border-zinc-800 bg-[#0a330a] z-10 flex-shrink-0">
            <div
              className={`${severeGlitchMode ? 'animate-screen-glitch glitch-effect-container' : ''} ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''}`}
            >
              <p className={`font-mono text-xs ${systemPowered ? 'text-[#65ff63]' : 'text-[#2a5f2a]'} ${glitchClass} ${severeGlitchMode ? 'animate-rgb-split' : ''}`}>
                {isReady ? (
                  <TypewriterText
                    text="STATUS: READY TO RECEIVE"
                    glitched={severeGlitchMode || textGlitchEffect}
                    applyGlitch={applyTextGlitch}
                    speed="normal"
                  />
                ) : (
                  <TypewriterText
                    text="STATUS: AWAITING CONNECTION"
                    glitched={severeGlitchMode || textGlitchEffect}
                    applyGlitch={applyTextGlitch}
                    speed="normal"
                  />
                )}
              </p>
            </div>
          </div>
        )}
        <div
          className={`flex-grow flex flex-col items-center justify-center p-3 relative z-10 ${
            systemPowered && redeemDisplayBooted ? 'bg-[#126d12]' : 'bg-[#0a290a]'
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
            ) : selectedBurnTokens.length === 0 && !(isCampaignMode && hasRedeemCredits) ? (
              <div className="text-[#65ff63] text-center p-4 font-mono text-xs">
                <TypewriterText
                  text="SELECT A TOKEN IN THE BURN PANEL"
                  glitched={severeGlitchMode || textGlitchEffect}
                  applyGlitch={applyTextGlitch}
                />
              </div>
            ) : showRedeemContent ? (
              <div
                className={`w-full h-full flex flex-col items-center justify-center animate-fadeIn ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''} ${severeGlitchMode ? 'animate-distortion-wave' : ''}`}
              >
                <p className={`text-[#65ff63] text-xs mb-1 font-mono ${glitchClass}`}>
                  <TypewriterText
                    text="TOKEN AVAILABLE FOR REDEEM:"
                    glitched={severeGlitchMode || textGlitchEffect}
                    applyGlitch={applyTextGlitch}
                    speed="normal"
                  />
                </p>
                {isCampaignMode && campaign && campaign.redeemCredits > 0 && (
                  <p className="text-[#65ff63] text-xs mb-4 font-mono">
                    {creditsPerRedeem > 1
                      ? `${campaign.redeemCredits} / ${creditsPerRedeem} credits${campaign.redeemCredits >= creditsPerRedeem ? ' — Ready to redeem' : ' needed'}`
                      : `${campaign.redeemCredits} credit(s) — Ready to redeem`}
                  </p>
                )}
                {isCampaignMode && campaign && (campaign.campaignData.redeem_fee ?? 0) > 0 && (
                  <p className="text-amber-400 text-xs mb-2 font-mono">
                    Redeem costs {(campaign.campaignData.redeem_fee / 1_000_000).toFixed(2)} tez
                  </p>
                )}
                {(!isCampaignMode || !campaign || campaign.redeemCredits === 0) && <div className="mb-4" />}
                <div className={`relative w-full max-w-[70%] aspect-square mx-auto flex-shrink-0 ${severeGlitchMode ? 'animate-glitch' : ''}`}>
                  <Image
                    src={effectiveRedeemTokens[0].image}
                    alt={`NFT #${effectiveRedeemTokens[0].id}`}
                    fill
                    sizes="200px"
                    className={`rounded object-contain mix-blend-screen ${severeGlitchMode ? 'animate-screen-glitch' : ''}`}
                  />
                  <div className="absolute inset-0 bg-[#65ff63] opacity-30 mix-blend-color" />
                  <div className="absolute inset-0 bg-[linear-gradient(rgba(0,20,0,0.1)_1px,transparent_1px)] bg-[length:2px_2px]" />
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
            ) : (
              <div className="text-[#65ff63] text-center p-4 font-mono text-xs">
                <span className={glitchClass}>
                  <TypewriterText
                    text="NO TOKEN AVAILABLE FOR REDEEM"
                    glitched={severeGlitchMode || textGlitchEffect}
                    applyGlitch={applyTextGlitch}
                  />
                </span>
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
  )
}
