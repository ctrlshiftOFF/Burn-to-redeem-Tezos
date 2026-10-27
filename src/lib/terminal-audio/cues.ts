/**
 * Rising-edge cues from terminal state. Pure — the hook applies them.
 * Text glitches sound on about half of the visual edges (coin flip injected).
 */

export const TEXT_GLITCH_CHANCE = 0.5

export interface AudioCueSnapshot {
  systemPowered: boolean
  controlDisplayBooted: boolean
  burnDisplayBooted: boolean
  redeemDisplayBooted: boolean
  displayGlitch: boolean
  textGlitchEffect: boolean
  severeGlitchMode: boolean
  overlayCrescendo: boolean
}

export type AudioCue =
  | { type: 'powerOn' }
  | { type: 'powerOff' }
  | { type: 'panelBoot'; panel: 'control' | 'burn' | 'redeem' }
  | { type: 'displayGlitch' }
  | { type: 'textGlitch' }
  | { type: 'severeStart' }
  | { type: 'severeEnd' }
  | { type: 'crescendo' }
  | { type: 'crescendoEnd' }

export interface CableFlowSample {
  cables: Array<{ positions: number[] }>
}

export function diffAudioCues(
  prev: AudioCueSnapshot,
  next: AudioCueSnapshot,
  random: () => number = Math.random,
): AudioCue[] {
  const cues: AudioCue[] = []
  const poweringOff = prev.systemPowered && !next.systemPowered

  if (!prev.systemPowered && next.systemPowered) cues.push({ type: 'powerOn' })

  const live = next.systemPowered
  if (live && !prev.controlDisplayBooted && next.controlDisplayBooted) {
    cues.push({ type: 'panelBoot', panel: 'control' })
  }
  if (live && !prev.burnDisplayBooted && next.burnDisplayBooted) {
    cues.push({ type: 'panelBoot', panel: 'burn' })
  }
  if (live && !prev.redeemDisplayBooted && next.redeemDisplayBooted) {
    cues.push({ type: 'panelBoot', panel: 'redeem' })
  }

  if (live && !prev.displayGlitch && next.displayGlitch) cues.push({ type: 'displayGlitch' })
  if (live && !prev.textGlitchEffect && next.textGlitchEffect && random() < TEXT_GLITCH_CHANCE) {
    cues.push({ type: 'textGlitch' })
  }

  if (live && !prev.severeGlitchMode && next.severeGlitchMode) cues.push({ type: 'severeStart' })
  if (prev.severeGlitchMode && !next.severeGlitchMode) cues.push({ type: 'severeEnd' })

  if (live && !prev.overlayCrescendo && next.overlayCrescendo) cues.push({ type: 'crescendo' })
  if (prev.overlayCrescendo && !next.overlayCrescendo) cues.push({ type: 'crescendoEnd' })

  if (poweringOff) cues.push({ type: 'powerOff' })
  return cues
}
