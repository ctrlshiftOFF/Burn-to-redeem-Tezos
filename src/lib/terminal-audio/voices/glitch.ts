import { pickGlitchVariant, type GlitchVariant } from '../drift'
import { createNoiseBuffer, startLoop } from '../noise'

const COOLDOWN_MS = 700

export interface GlitchVoice {
  play(kind: 'display' | 'text' | 'severe' | 'impact', at: number, nowMs: number): boolean
  setBed(on: boolean, at: number): void
  tick(dtSec: number, at: number): void
  stop(at: number): void
}

export function createGlitch(
  ctx: AudioContext,
  destination: AudioNode,
  onDuck: (at: number) => void,
): GlitchVoice {
  let lastMs = -COOLDOWN_MS
  let bedSource: AudioBufferSourceNode | null = null
  let bedFilter: BiquadFilterNode | null = null
  let bedGain: GainNode | null = null
  let bedLfo: OscillatorNode | null = null
  let bedOn = false

  function cooled(nowMs: number): boolean {
    return nowMs - lastMs >= COOLDOWN_MS
  }

  function mark(nowMs: number) {
    lastMs = nowMs
  }

  function envGain(at: number, peak: number, seconds: number): GainNode {
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak), at + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds)
    gain.connect(destination)
    return gain
  }

  function playVariant(variant: GlitchVariant, at: number, peak: number) {
    if (variant === 'squeal') {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      const seconds = 0.07 + Math.random() * 0.05
      osc.frequency.setValueAtTime(500 + Math.random() * 400, at)
      osc.frequency.exponentialRampToValueAtTime(1600 + Math.random() * 1200, at + seconds)
      osc.connect(envGain(at, peak, seconds))
      osc.start(at)
      osc.stop(at + seconds + 0.02)
      return
    }
    if (variant === 'buzz') {
      const osc = ctx.createOscillator()
      osc.type = 'square'
      const seconds = 0.06 + Math.random() * 0.06
      osc.frequency.value = 70 + Math.random() * 90
      const gain = envGain(at, peak * 0.45, seconds)
      osc.connect(gain)
      osc.start(at)
      osc.stop(at + seconds + 0.02)
      return
    }
    if (variant === 'stutter') {
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = 900 + Math.random() * 800
      filter.Q.value = 4
      const gain = ctx.createGain()
      const chops = 4 + Math.floor(Math.random() * 4)
      gain.gain.setValueAtTime(0, at)
      for (let i = 0; i < chops; i++) {
        const start = at + i * 0.02
        gain.gain.setValueAtTime(peak, start)
        gain.gain.setValueAtTime(0, start + 0.008)
      }
      const source = startLoop(ctx, createNoiseBuffer(ctx, 0.4))
      source.connect(filter).connect(gain).connect(destination)
      const end = at + chops * 0.02 + 0.02
      source.stop(end)
      return
    }
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 500 + Math.random() * 300
    const seconds = 0.08 + Math.random() * 0.08
    const gain = envGain(at, peak * (0.45 + Math.random() * 0.55), seconds)
    const frames = Math.floor(ctx.sampleRate * seconds)
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let held = 0
    const holdFor = 8 + Math.floor(Math.random() * 20)
    for (let i = 0; i < frames; i++) {
      if (i % holdFor === 0) held = Math.random() * 2 - 1
      data[i] = held
    }
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(filter).connect(gain)
    source.start(at)
    source.stop(at + seconds + 0.02)
  }

  return {
    play(kind, at, nowMs) {
      if (!cooled(nowMs)) return false
      mark(nowMs)
      onDuck(at)
      if (kind === 'text') {
        playVariant(Math.random() < 0.5 ? 'squeal' : 'buzz', at, 0.12)
        return true
      }
      if (kind === 'severe') {
        playVariant('hold', at, 0.28)
        playVariant('stutter', at + 0.05, 0.16)
        return true
      }
      if (kind === 'impact') {
        playVariant(pickGlitchVariant(), at, 0.18)
        return true
      }
      playVariant(Math.random() < 0.5 ? 'hold' : 'stutter', at, 0.16)
      return true
    },
    setBed(on, at) {
      if (on === bedOn) return
      bedOn = on
      if (!on) {
        const gain = bedGain
        const source = bedSource
        const lfo = bedLfo
        bedSource = null
        bedLfo = null
        bedFilter = null
        bedGain = null
        gain?.gain.setTargetAtTime(0, at, 0.05)
        try {
          source?.stop(at + 0.2)
          lfo?.stop(at + 0.2)
        } catch {
          // already stopped
        }
        window.setTimeout(() => gain?.disconnect(), 250)
        return
      }
      bedFilter = ctx.createBiquadFilter()
      bedFilter.type = 'bandpass'
      bedFilter.frequency.value = 640
      bedFilter.Q.value = 2
      bedGain = ctx.createGain()
      bedGain.gain.value = 0
      bedSource = startLoop(ctx, createNoiseBuffer(ctx, 3.3), 0.65)
      bedSource.connect(bedFilter).connect(bedGain).connect(destination)
      bedLfo = ctx.createOscillator()
      bedLfo.type = 'square'
      bedLfo.frequency.value = 5
      const depth = ctx.createGain()
      depth.gain.value = 0.012
      bedLfo.connect(depth).connect(bedGain.gain)
      bedLfo.start(at)
      bedGain.gain.setTargetAtTime(0.02, at, 0.08)
    },
    tick(_dtSec, at) {
      if (!bedOn || !bedLfo || !bedFilter) return
      const wobble = 3 + ((Math.sin(at * 0.37) + 1) * 0.5) * 8
      bedLfo.frequency.setTargetAtTime(wobble, at, 0.2)
      bedFilter.frequency.setTargetAtTime(480 + wobble * 40, at, 0.2)
    },
    stop(at) {
      this.setBed(false, at)
    },
  }
}
