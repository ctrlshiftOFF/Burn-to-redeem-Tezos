'use client'

import { useEffect, useRef } from 'react'
import type { AudioCueSnapshot } from '@/lib/terminal-audio/cues'
import { applyAudioCues, diffAudioCues } from '@/lib/terminal-audio/engine'

/** Applies terminal audio cues when burn/redeem flags change. Does not own that state. */
export function useTerminalAudio(state: AudioCueSnapshot): void {
  const {
    systemPowered,
    controlDisplayBooted,
    burnDisplayBooted,
    redeemDisplayBooted,
    displayGlitch,
    textGlitchEffect,
    severeGlitchMode,
    overlayCrescendo,
  } = state
  const prevRef = useRef<AudioCueSnapshot | null>(null)

  useEffect(() => {
    const next: AudioCueSnapshot = {
      systemPowered,
      controlDisplayBooted,
      burnDisplayBooted,
      redeemDisplayBooted,
      displayGlitch,
      textGlitchEffect,
      severeGlitchMode,
      overlayCrescendo,
    }
    if (prevRef.current) applyAudioCues(diffAudioCues(prevRef.current, next))
    prevRef.current = next
  }, [
    systemPowered,
    controlDisplayBooted,
    burnDisplayBooted,
    redeemDisplayBooted,
    displayGlitch,
    textGlitchEffect,
    severeGlitchMode,
    overlayCrescendo,
  ])
}
