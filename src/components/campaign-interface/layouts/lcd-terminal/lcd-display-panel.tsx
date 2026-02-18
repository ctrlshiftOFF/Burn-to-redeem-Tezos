"use client"

import React from 'react'

interface LcdDisplayPanelProps {
  title?: React.ReactNode
  booted: boolean
  systemPowered: boolean
  severeGlitchMode: boolean
  displayFlicker: boolean
  displayShake?: boolean
  displayOffset?: boolean
  className?: string
  contentClassName?: string
  children: React.ReactNode
}

export function LcdDisplayPanel({
  title,
  booted,
  systemPowered,
  severeGlitchMode,
  displayFlicker,
  displayShake = false,
  displayOffset = false,
  className = '',
  contentClassName = '',
  children,
}: LcdDisplayPanelProps) {
  const hasGlow = systemPowered && booted
  return (
    <div
      className={`w-full border-2 border-zinc-800 rounded-none p-0 font-mono min-h-0 flex-1 flex flex-col relative overflow-hidden ${className} ${
        hasGlow ? 'shadow-[0_0_10px_3px_rgba(0,255,0,0.15)]' : ''
      }`}
    >
      <div className="absolute inset-0 bg-[#0a290a] pointer-events-none" />
      {systemPowered && (
        <>
          <div className="absolute inset-0 bg-[#126d12] box-border border border-[#1a8f1a] pointer-events-none" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none" />
          <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,50,0,0.1)_1px,transparent_1px)] bg-[length:3px_3px] pointer-events-none" />
          <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(0,0,0,0.07)_1px,transparent_1px)] bg-[length:100%_3px] pointer-events-none" />
          <div className="scanline-effect" />
          {severeGlitchMode && (
            <>
              <div className="absolute inset-0 bg-[#65ff63] opacity-5 mix-blend-screen" />
              <div className="absolute h-[1px] w-full bg-white opacity-40 top-[33%] left-0 animate-pulse" />
              <div className="absolute h-[1px] w-full bg-white opacity-30 top-[78%] left-0 animate-pulse" style={{ animationDelay: '0.3s' }} />
            </>
          )}
          {displayFlicker && (
            <div className="absolute inset-0 bg-[#65ff63] opacity-10 mix-blend-screen animate-pulse" />
          )}
          <div className="absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-[#0c3d0c] to-[#126d12] pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-[#0c3d0c] to-[#126d12] pointer-events-none" />
          <div className="absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-[#0c3d0c] to-[#126d12] pointer-events-none" />
          <div className="absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-[#0c3d0c] to-[#126d12] pointer-events-none" />
        </>
      )}
      {title != null && (
        <div className="border-b-2 border-zinc-800 py-1 px-2 bg-[#0c3d0c] bg-opacity-90 relative z-10 flex-shrink-0">
          {title}
        </div>
      )}
      <div className={`flex-1 flex flex-col relative z-10 min-h-0 ${contentClassName}`}>{children}</div>
      {hasGlow && (
        <>
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-white opacity-5 pointer-events-none" />
          <div className="absolute inset-x-0 top-0 h-8 bg-white opacity-5 transform origin-top scale-y-75 pointer-events-none" />
        </>
      )}
    </div>
  )
}
