import type { CableFlowSample } from '../cues'
import { createNoiseBuffer, startLoop } from '../noise'

interface CableRig {
  filter: BiquadFilterNode
  gain: GainNode
  source: AudioBufferSourceNode
}

export interface FluidVoice {
  sync(sample: CableFlowSample, at: number): void
  stop(at: number): void
}

function swell(position: number): number {
  const local = position < 0.5 ? position / 0.5 : (position - 0.5) / 0.5
  const clamped = Math.min(1, Math.max(0, local))
  return Math.sin(clamped * Math.PI)
}

export function createFluid(ctx: AudioContext, destination: AudioNode): FluidVoice {
  let rigs: CableRig[] = []

  function ensure(count: number) {
    while (rigs.length < count) {
      const index = rigs.length
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = 3.2
      filter.frequency.value = 420
      const gain = ctx.createGain()
      gain.gain.value = 0
      const source = startLoop(ctx, createNoiseBuffer(ctx, 2.1 + index * 0.8), 0.9 + index * 0.07)
      source.connect(filter).connect(gain).connect(destination)
      rigs.push({ filter, gain, source })
    }
  }

  return {
    sync(sample: CableFlowSample, at: number) {
      ensure(sample.cables.length)
      sample.cables.forEach((cable, index) => {
        const rig = rigs[index]
        if (!rig || cable.positions.length === 0) return
        let peak = 0
        let freqAcc = 0
        for (const position of cable.positions) {
          peak = Math.max(peak, swell(position))
          freqAcc += position
        }
        const avg = freqAcc / cable.positions.length
        rig.filter.frequency.setTargetAtTime(180 + avg * 1700, at, 0.08)
        rig.gain.gain.setTargetAtTime(0.01 + peak * 0.055, at, 0.08)
      })
    },
    stop(at: number) {
      for (const rig of rigs) {
        rig.gain.gain.setTargetAtTime(0, at, 0.05)
        try {
          rig.source.stop(at + 0.2)
        } catch {
          // already stopped
        }
      }
      rigs = []
    },
  }
}
