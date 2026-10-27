import { createRandomWalk } from '../drift'
import { softClipCurve } from '../noise'

const HUM_A_HZ = 55
const HUM_B_HZ = 55.37
const HUM_LEVEL = 0.42

export interface HumVoice {
  start(at: number): void
  stop(at: number, fadeSec: number): void
  tick(dtSec: number, at: number): void
  duck(at: number): void
}

export function createHum(ctx: AudioContext, destination: AudioNode): HumVoice {
  const output = ctx.createGain()
  output.gain.value = 0
  output.connect(destination)

  const shaper = ctx.createWaveShaper()
  shaper.curve = softClipCurve()
  shaper.oversample = '2x'
  shaper.connect(output)

  const detuneWalk = createRandomWalk({
    min: -7,
    max: 9,
    slewPerSec: 1.4,
    initial: 0,
    retargetMinSec: 3,
    retargetMaxSec: 8,
  })

  let oscA: OscillatorNode | null = null
  let oscB: OscillatorNode | null = null
  let lfo: OscillatorNode | null = null
  let lfoGain: GainNode | null = null
  let running = false

  return {
    start(at: number) {
      if (running) return
      running = true
      const gainA = ctx.createGain()
      gainA.gain.value = 0.22
      const gainB = ctx.createGain()
      gainB.gain.value = 0.16
      oscA = ctx.createOscillator()
      oscA.type = 'sine'
      oscA.frequency.value = HUM_A_HZ
      oscB = ctx.createOscillator()
      oscB.type = 'sine'
      oscB.frequency.value = HUM_B_HZ
      oscA.connect(gainA).connect(shaper)
      oscB.connect(gainB).connect(shaper)
      oscA.start(at)
      oscB.start(at)

      lfo = ctx.createOscillator()
      lfo.frequency.value = 0.25
      lfoGain = ctx.createGain()
      lfoGain.gain.value = 0.06
      lfo.connect(lfoGain).connect(output.gain)
      lfo.start(at)

      output.gain.cancelScheduledValues(at)
      output.gain.setValueAtTime(0, at)
      output.gain.linearRampToValueAtTime(HUM_LEVEL, at + 0.5)
    },
    stop(at: number, fadeSec: number) {
      if (!running) return
      running = false
      lfoGain?.disconnect()
      output.gain.cancelScheduledValues(at)
      output.gain.setValueAtTime(output.gain.value, at)
      output.gain.linearRampToValueAtTime(0, at + fadeSec)
      const end = at + fadeSec
      try {
        oscA?.stop(end)
        oscB?.stop(end)
        lfo?.stop(end)
      } catch {
        // Oscillators throw if stop() is called twice.
      }
      oscA = null
      oscB = null
      lfo = null
      lfoGain = null
    },
    tick(dtSec: number, at: number) {
      if (!running || !oscB) return
      oscB.detune.setTargetAtTime(detuneWalk.step(dtSec), at, 0.25)
    },
    duck(at: number) {
      if (!running) return
      output.gain.cancelScheduledValues(at)
      output.gain.setValueAtTime(Math.max(0.05, output.gain.value), at)
      output.gain.linearRampToValueAtTime(HUM_LEVEL * 0.35, at + 0.03)
      output.gain.linearRampToValueAtTime(HUM_LEVEL, at + 0.18)
    },
  }
}
