'use client'

import React from 'react'
import { TypewriterText } from './typewriter-text'

export type LandingAttractVariant = 'burn' | 'redeem'

interface LandingAttractDisplayProps {
  variant: LandingAttractVariant
  phrase: string
  severeGlitchMode: boolean
  glitchClass: string
}

const MODULE_LABEL: Record<LandingAttractVariant, string> = {
  burn: 'BURN MODULE',
  redeem: 'REDEEM MODULE',
}

const STATUS_LABEL: Record<LandingAttractVariant, string> = {
  burn: 'INPUT SIDE — STANDBY',
  redeem: 'OUTPUT SIDE — STANDBY',
}

/**
 * Arcade attract screen for the landing hub (no campaign loaded).
 */
export function LandingAttractDisplay({
  variant,
  phrase,
  severeGlitchMode,
  glitchClass,
}: LandingAttractDisplayProps) {
  return (
    <div className="text-[#65ff63] text-center p-4 font-mono text-xs flex flex-col items-center justify-center gap-4 min-h-0 flex-1 w-full animate-fadeIn">
      <div className="w-full max-w-[min(38vh,280px)] space-y-1 opacity-90">
        <p className={`text-[10px] tracking-widest uppercase ${glitchClass}`}>
          {MODULE_LABEL[variant]} v2.1
        </p>
        <p className="text-[10px] tracking-wide uppercase text-[#65ff63]/75">
          {STATUS_LABEL[variant]}
        </p>
        <div className="border border-[#65ff63]/40 my-2" aria-hidden />
      </div>

      <div
        className={`min-h-[3.5rem] flex items-center justify-center px-2 max-w-full ${glitchClass} ${severeGlitchMode ? 'animate-rgb-split' : ''}`}
      >
        {phrase ? (
          <TypewriterText
            key={phrase}
            text={phrase}
            severeGlitch={severeGlitchMode}
            speed="fast"
            className="text-xs sm:text-sm leading-snug uppercase tracking-wide"
          />
        ) : null}
      </div>

      <div className="flex items-center gap-2 text-[10px] text-[#65ff63]/60 uppercase tracking-widest">
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#65ff63] animate-pulse" />
        <span>Attract mode</span>
      </div>
    </div>
  )
}
