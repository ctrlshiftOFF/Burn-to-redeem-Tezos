"use client"

import React from 'react'
import Image from 'next/image'
import { motion } from 'framer-motion'
import { TypewriterText } from './typewriter-text'
import { LcdDisplayPanel } from './lcd-display-panel'
import type { NFTToken } from '@/context/tezos-context'

interface BurnPanelProps {
  systemPowered: boolean
  burnDisplayBooted: boolean
  severeGlitchMode: boolean
  displayFlicker: boolean
  displayShake: boolean
  displayOffset: boolean
  textGlitchEffect: boolean
  selectedBurnToken: NFTToken | null
  burnedDisplayPhase: 'idle' | 'fragmenting' | 'gone'
  effectiveBurnTokens: NFTToken[]
  isCampaignMode: boolean
  simulationScheme: unknown
  isConnected: boolean
  applyTextGlitch: (text: string) => string
  addToDisplay: (msg: string) => void
  setSelectedBurnToken: (token: NFTToken | null) => void
  startProcess: () => void
}

export function BurnPanel({
  systemPowered,
  burnDisplayBooted,
  severeGlitchMode,
  displayFlicker,
  displayShake,
  displayOffset,
  textGlitchEffect,
  selectedBurnToken,
  burnedDisplayPhase,
  effectiveBurnTokens,
  isCampaignMode,
  simulationScheme,
  isConnected,
  applyTextGlitch,
  addToDisplay,
  setSelectedBurnToken,
  startProcess,
}: BurnPanelProps) {
  const glitchClass = severeGlitchMode ? 'animate-glitch-severe' : textGlitchEffect ? 'animate-glitch' : ''
  const canBurn = systemPowered && (isCampaignMode || !!simulationScheme || isConnected) && !!selectedBurnToken

  const title = (
    <div className="text-xs text-[#6bd865] flex justify-between items-center">
      <span className={`font-bold tracking-widest ${!systemPowered ? 'opacity-0' : ''} ${glitchClass}`}>
        {systemPowered && burnDisplayBooted ? (
          <TypewriterText
            text="BURN_SELECTION"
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

  const showTokenSelect = systemPowered && burnDisplayBooted && (isCampaignMode || !!simulationScheme || isConnected)
  const isReady = isCampaignMode || !!simulationScheme || isConnected

  return (
    <div className="h-[90%] aspect-[16/16] min-w-0 bg-zinc-800 rounded-lg border-2 border-zinc-600 p-2 sm:p-3 relative z-10 transform skew-x-2 shadow-xl flex flex-col">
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
        {showTokenSelect && (
          <div className="px-3 py-2 border-b border-zinc-800 bg-[#0a330a] z-10 flex-shrink-0 relative">
            <div
              className={`${severeGlitchMode ? 'animate-screen-glitch glitch-effect-container' : ''} ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''}`}
            >
              <select
                className={`w-full bg-[#0a290a] font-mono text-xs rounded border border-[#208020] focus:border-[#65ff63] focus:outline-none appearance-none p-1.5 ${
                  systemPowered && isConnected ? 'text-[#65ff63]' : 'text-[#2a5f2a]'
                } ${severeGlitchMode ? 'animate-rgb-split' : ''}`}
                onChange={e => {
                  if (systemPowered) {
                    const selected = effectiveBurnTokens.find(t => t.id === e.target.value)
                    setSelectedBurnToken(selected ?? null)
                    if (selected) addToDisplay(`SELECIONADO: TOKEN #${selected.id}`)
                  }
                }}
                value={selectedBurnToken?.id ?? ''}
                disabled={!systemPowered || (!isCampaignMode && !simulationScheme && !isConnected)}
              >
                <option value="" className={`bg-black text-[#65ff63] ${glitchClass}`}>
                  SELECIONE UM TOKEN PARA QUEIMAR
                </option>
                {effectiveBurnTokens.map(token => (
                  <option key={token.id} value={token.id} className={`bg-black text-[#65ff63] ${glitchClass}`}>
                    TOKEN #{token.id}: {token.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="absolute inset-y-0 right-3 top-8 flex items-center px-2 pointer-events-none">
              <svg
                className={`w-4 h-4 ${systemPowered ? 'text-[#65ff63]' : 'text-[#2a5f2a]'}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        )}
        <div
          className={`flex-grow flex items-center justify-center p-3 relative z-10 ${
            systemPowered && burnDisplayBooted ? 'bg-[#126d12]' : 'bg-[#0a290a]'
          }`}
        >
          <div className={severeGlitchMode ? 'animate-screen-glitch glitch-effect-container' : ''}>
            {!systemPowered ? (
              <div className="text-[#0a290a]">DESLIGADO</div>
            ) : !burnDisplayBooted ? (
              <div className="text-[#65ff63] text-center p-4 font-mono text-xs flex flex-col items-center justify-center animate-fadeIn">
                <div className={`mb-4 ${glitchClass} ${severeGlitchMode ? 'animate-rgb-split' : ''}`}>
                  <TypewriterText
                    text="INICIALIZANDO MÓDULO BURN..."
                    glitched={severeGlitchMode || textGlitchEffect}
                    applyGlitch={applyTextGlitch}
                  />
                </div>
                <div className="w-16 h-16 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin" />
              </div>
            ) : !isReady ? (
              <div className="text-[#65ff63] text-center p-4 font-mono text-xs">
                <span className={`${glitchClass} ${severeGlitchMode ? 'animate-rgb-split' : ''}`}>
                  <TypewriterText
                    text="AGUARDANDO CONEXÃO DE WALLET"
                    glitched={severeGlitchMode || textGlitchEffect}
                    applyGlitch={applyTextGlitch}
                  />
                </span>
                <div className="mt-4 w-12 h-12 border-4 border-[#65ff63] border-t-transparent rounded-full animate-spin mx-auto" />
              </div>
            ) : burnedDisplayPhase === 'gone' ? (
              <div className="text-[#65ff63] text-center p-4 font-mono text-xs flex flex-col items-center justify-center">
                <span className={glitchClass}>
                  <TypewriterText
                    text="ITEM QUEIMADO"
                    glitched={severeGlitchMode || textGlitchEffect}
                    applyGlitch={applyTextGlitch}
                  />
                </span>
                <p className="mt-2 text-[#2a5f2a]">AGUARDANDO RESGATE</p>
              </div>
            ) : selectedBurnToken ? (
              <div
                className={`w-full max-w-[70%] aspect-square mx-auto relative flex-shrink-0 ${displayShake ? 'animate-shake' : ''} ${displayOffset ? 'animate-offset' : ''} ${severeGlitchMode ? 'animate-distortion-wave' : ''} ${burnedDisplayPhase === 'fragmenting' ? 'animate-fragment-out' : ''}`}
              >
                <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
                  <div className={`relative w-full h-full ${severeGlitchMode ? 'animate-glitch' : ''}`}>
                    <Image
                      src={selectedBurnToken.image}
                      alt={`NFT #${selectedBurnToken.id}`}
                      fill
                      sizes="200px"
                      className={`rounded object-contain mix-blend-screen ${severeGlitchMode ? 'animate-screen-glitch' : ''}`}
                    />
                    <div className="absolute inset-0 bg-[#65ff63] opacity-30 mix-blend-color" />
                    <div className="absolute inset-0 bg-[linear-gradient(rgba(0,20,0,0.1)_1px,transparent_1px)] bg-[length:2px_2px]" />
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
                {burnedDisplayPhase !== 'fragmenting' && (
                  <div className="absolute bottom-[-20px] left-0 w-full text-center">
                    <p className={`text-[#65ff63] font-mono text-xs ${glitchClass}`}>
                      <TypewriterText
                        text={`TOKEN #${selectedBurnToken.id}`}
                        glitched={severeGlitchMode || textGlitchEffect}
                        applyGlitch={applyTextGlitch}
                        speed="fast"
                      />
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-[#65ff63] text-center p-4 font-mono text-xs">
                <span className={glitchClass}>
                  <TypewriterText
                    text="SELECIONE UM TOKEN NO MENU ACIMA"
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
              ${canBurn ? 'bg-red-500' : 'bg-red-800'}`}
            onClick={startProcess}
            whileTap={canBurn ? { scale: 0.92 } : {}}
            transition={{ type: 'spring', stiffness: 500, damping: 15 }}
            disabled={!systemPowered || (!isCampaignMode && !simulationScheme && !isConnected) || !selectedBurnToken}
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
            <span className="mt-1">QUEIMAR</span>
          </div>
        </div>
      </div>
      <div className="absolute left-[-8px] top-1/2 transform -translate-y-1/2 w-6 h-10 bg-zinc-700 border-2 border-zinc-600 rounded-l flex items-center justify-center">
        <div className="w-4 h-4 bg-yellow-500 rounded-full animate-pulse opacity-60" />
      </div>
    </div>
  )
}
