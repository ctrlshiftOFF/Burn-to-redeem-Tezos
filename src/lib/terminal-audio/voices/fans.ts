import { createRandomWalk } from '../drift'
import { createNoiseBuffer, startLoop } from '../noise'
import { SEVERE_RAMP_SEC } from '../lights-pattern'

interface FanRig {
  noise: AudioBufferSourceNode
  tone: OscillatorNode
  band: BiquadFilterNode
  noiseGain: GainNode
  toneGain: GainNode
  bearingHz: number
  airHz: ReturnType<typeof createRandomWalk>
  rate: ReturnType<typeof createRandomWalk>
}

const FAN_LAYOUT = [
  { bearingHz: 47, airHz: 190, pan: -0.42, bufferSec: 2.3 },
  { bearingHz: 61, airHz: 270, pan: 0.08, bufferSec: 3.7 },
  { bearingHz: 73, airHz: 340, pan: 0.48, bufferSec: 5.1 },
] as const

export interface FanVoice {
  start(at: number): void
  stop(at: number, fadeSec: number): void
  tick(dtSec: number, at: number): void
  setSevere(on: boolean): void
}

export function createFans(ctx: AudioContext, destination: AudioNode): FanVoice {
  const output = ctx.createGain()
  output.gain.value = 0
  output.connect(destination)

  let rigs: FanRig[] = []
  let running = false
  let severe = false
  let severeMix = 0

  return {
    start(at: number) {
      if (running) return
      running = true
      severeMix = 0
      rigs = FAN_LAYOUT.map(layout => {
        const band = ctx.createBiquadFilter()
        band.type = 'bandpass'
        band.frequency.value = layout.airHz
        band.Q.value = 0.7
        const noiseGain = ctx.createGain()
        noiseGain.gain.value = 0.045
        const toneGain = ctx.createGain()
        toneGain.gain.value = 0.018
        const panner = ctx.createStereoPanner()
        panner.pan.value = layout.pan
        const noise = startLoop(ctx, createNoiseBuffer(ctx, layout.bufferSec), 1)
        noise.connect(band).connect(noiseGain).connect(panner).connect(output)
        const tone = ctx.createOscillator()
        tone.type = 'sine'
        tone.frequency.value = layout.bearingHz
        tone.connect(toneGain).connect(panner)
        tone.start(at)
        return {
          noise,
          tone,
          band,
          noiseGain,
          toneGain,
          bearingHz: layout.bearingHz,
          airHz: createRandomWalk({
            min: layout.airHz * 0.82,
            max: layout.airHz * 1.18,
            slewPerSec: 12,
            initial: layout.airHz,
            retargetMinSec: 2.5,
            retargetMaxSec: 7,
          }),
          rate: createRandomWalk({
            min: 0.86,
            max: 1.14,
            slewPerSec: 0.05,
            initial: 1,
            retargetMinSec: 3,
            retargetMaxSec: 9,
          }),
        }
      })
      output.gain.cancelScheduledValues(at)
      output.gain.setValueAtTime(0, at)
      output.gain.linearRampToValueAtTime(1, at + 0.35)
    },
    stop(at: number, fadeSec: number) {
      if (!running) return
      running = false
      output.gain.cancelScheduledValues(at)
      output.gain.setValueAtTime(output.gain.value, at)
      output.gain.linearRampToValueAtTime(0, at + fadeSec)
      const end = at + fadeSec
      for (const rig of rigs) {
        try {
          rig.noise.stop(end)
          rig.tone.stop(end)
        } catch {
          // already stopped
        }
      }
      rigs = []
    },
    tick(dtSec: number, at: number) {
      if (!running) return
      const target = severe ? 1 : 0
      const step = dtSec / SEVERE_RAMP_SEC
      if (severeMix < target) severeMix = Math.min(target, severeMix + step)
      else if (severeMix > target) severeMix = Math.max(target, severeMix - step)
      const boost = 1 + severeMix * 0.45
      for (const rig of rigs) {
        rig.band.frequency.setTargetAtTime(rig.airHz.step(dtSec) * boost, at, 0.2)
        rig.tone.frequency.setTargetAtTime(rig.bearingHz * boost, at, 0.2)
        rig.noise.playbackRate.setTargetAtTime(rig.rate.step(dtSec) * boost, at, 0.3)
      }
    },
    setSevere(on: boolean) {
      severe = on
    },
  }
}
