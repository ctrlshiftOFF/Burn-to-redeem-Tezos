import { createNoiseBuffer } from '../noise'

const PANEL_HZ = { control: 2100, burn: 2480, redeem: 2860 } as const

export interface PowerVoice {
  click(at: number): void
  sweepUp(at: number): void
  sweepDown(at: number): void
  phosphor(panel: keyof typeof PANEL_HZ, at: number): void
  tick(at: number): void
  thud(at: number): void
}

function decayTone(
  ctx: AudioContext,
  destination: AudioNode,
  at: number,
  fromHz: number,
  toHz: number,
  seconds: number,
  peak: number,
  type: OscillatorType = 'sine',
) {
  const osc = ctx.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(Math.max(1, fromHz), at)
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), at + seconds)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(peak, at + Math.min(0.02, seconds * 0.2))
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds)
  osc.connect(gain).connect(destination)
  osc.start(at)
  osc.stop(at + seconds + 0.02)
}

export function createPower(ctx: AudioContext, destination: AudioNode): PowerVoice {
  function noiseBurst(at: number, seconds: number, peak: number, highpassHz: number) {
    const frames = Math.max(1, Math.floor(ctx.sampleRate * seconds))
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < frames; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames)
    }
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = highpassHz
    const gain = ctx.createGain()
    gain.gain.value = peak
    source.connect(filter).connect(gain).connect(destination)
    source.start(at)
  }

  return {
    click(at: number) {
      noiseBurst(at, 0.018, 0.35, 1800)
      decayTone(ctx, destination, at, 2400, 900, 0.05, 0.2)
    },
    sweepUp(at: number) {
      decayTone(ctx, destination, at, 70, 420, 0.5, 0.16)
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = 0.8
      filter.frequency.setValueAtTime(120, at)
      filter.frequency.exponentialRampToValueAtTime(900, at + 0.5)
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, at)
      gain.gain.exponentialRampToValueAtTime(0.08, at + 0.08)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.5)
      const source = ctx.createBufferSource()
      source.buffer = createNoiseBuffer(ctx, 0.5)
      source.connect(filter).connect(gain).connect(destination)
      source.start(at)
      source.stop(at + 0.52)
    },
    sweepDown(at: number) {
      decayTone(ctx, destination, at, 280, 42, 0.5, 0.18, 'triangle')
    },
    phosphor(panel, at) {
      const jitter = 0.92 + Math.random() * 0.16
      decayTone(ctx, destination, at, PANEL_HZ[panel] * jitter, PANEL_HZ[panel] * 0.45, 0.07, 0.14)
    },
    tick(at: number) {
      decayTone(ctx, destination, at, 600 + Math.random() * 500, 180, 0.04, 0.035)
    },
    thud(at: number) {
      decayTone(ctx, destination, at, 90 + Math.random() * 30, 36, 0.12, 0.28, 'sine')
    },
  }
}
