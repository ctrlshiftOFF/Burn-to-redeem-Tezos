import { createIrregularClock, createRandomWalk } from '../drift'
import {
  BLACKOUT_PERIOD_SEC,
  CRESCENDO_SEC,
  FLICKER_PERIOD_SEC,
  flickerBrightness,
  isBlackout,
} from '../lights-pattern'
import { createNoiseBuffer, startLoop } from '../noise'

export type RoomMode = 'idle' | 'severe' | 'crescendo'

const AIR_LEVEL = 0.07
const LIGHT_LEVEL = 0.045

export interface RoomVoice {
  start(at: number): void
  stop(at: number, fadeSec: number): void
  tick(dtSec: number, at: number): void
  setMode(mode: RoomMode, at: number): void
}

export function createRoom(ctx: AudioContext, destination: AudioNode): RoomVoice {
  const airGain = ctx.createGain()
  airGain.gain.value = 0
  airGain.connect(destination)
  const airFilter = ctx.createBiquadFilter()
  airFilter.type = 'lowpass'
  airFilter.frequency.value = 360
  airFilter.connect(airGain)

  const lightGain = ctx.createGain()
  lightGain.gain.value = 0
  lightGain.connect(destination)
  const lightFilter = ctx.createBiquadFilter()
  lightFilter.type = 'bandpass'
  lightFilter.frequency.value = 1400
  lightFilter.Q.value = 6
  lightFilter.connect(lightGain)

  const rumbleGain = ctx.createGain()
  rumbleGain.gain.value = 0
  rumbleGain.connect(destination)
  const rumbleFilter = ctx.createBiquadFilter()
  rumbleFilter.type = 'lowpass'
  rumbleFilter.frequency.value = 140
  rumbleFilter.connect(rumbleGain)

  let airSource: AudioBufferSourceNode | null = null
  let lightSource: AudioBufferSourceNode | null = null
  let rumbleSource: AudioBufferSourceNode | null = null
  let running = false
  let mode: RoomMode = 'idle'
  let modeStartedAt = 0
  let idleWaitMs = 0
  let idleElapsedMs = 0

  const airClock = createIrregularClock({ minMs: 6000, maxMs: 18000 })
  const lightFreq = createRandomWalk({
    min: 900,
    max: 2200,
    slewPerSec: 80,
    initial: 1400,
    retargetMinSec: 2,
    retargetMaxSec: 6,
  })
  const airCutoff = createRandomWalk({
    min: 240,
    max: 520,
    slewPerSec: 18,
    initial: 360,
    retargetMinSec: 4,
    retargetMaxSec: 9,
  })

  function scheduleDips(at: number) {
    const drops = 1 + Math.floor(Math.random() * 3)
    let cursor = at
    for (let i = 0; i < drops; i++) {
      const dip = 0.04 + Math.random() * 0.05
      lightGain.gain.setValueAtTime(LIGHT_LEVEL, cursor)
      lightGain.gain.linearRampToValueAtTime(LIGHT_LEVEL * 0.15, cursor + 0.02)
      lightGain.gain.linearRampToValueAtTime(LIGHT_LEVEL, cursor + dip)
      cursor += dip + 0.03 + Math.random() * 0.05
    }
  }

  return {
    start(at: number) {
      if (running) return
      running = true
      mode = 'idle'
      modeStartedAt = at
      idleElapsedMs = 0
      idleWaitMs = airClock.nextDelayMs()
      airSource = startLoop(ctx, createNoiseBuffer(ctx, 4.3))
      airSource.connect(airFilter)
      lightSource = startLoop(ctx, createNoiseBuffer(ctx, 3.1), 0.73)
      lightSource.connect(lightFilter)
      rumbleSource = startLoop(ctx, createNoiseBuffer(ctx, 2.7), 0.4)
      rumbleSource.connect(rumbleFilter)
      airGain.gain.cancelScheduledValues(at)
      airGain.gain.setValueAtTime(0, at)
      airGain.gain.linearRampToValueAtTime(AIR_LEVEL, at + 0.08)
      lightGain.gain.cancelScheduledValues(at)
      lightGain.gain.setValueAtTime(0, at)
      lightGain.gain.linearRampToValueAtTime(LIGHT_LEVEL, at + 0.22)
      rumbleGain.gain.setValueAtTime(0, at)
    },
    stop(at: number, fadeSec: number) {
      if (!running) return
      running = false
      airGain.gain.cancelScheduledValues(at)
      airGain.gain.setValueAtTime(airGain.gain.value, at)
      airGain.gain.linearRampToValueAtTime(0, at + fadeSec)
      lightGain.gain.cancelScheduledValues(at)
      lightGain.gain.setValueAtTime(lightGain.gain.value, at)
      lightGain.gain.linearRampToValueAtTime(0, at + fadeSec)
      rumbleGain.gain.cancelScheduledValues(at)
      rumbleGain.gain.setValueAtTime(rumbleGain.gain.value, at)
      rumbleGain.gain.linearRampToValueAtTime(0, at + fadeSec)
      const end = at + fadeSec
      try {
        airSource?.stop(end)
        lightSource?.stop(end)
        rumbleSource?.stop(end)
      } catch {
        // already stopped
      }
      airSource = null
      lightSource = null
      rumbleSource = null
    },
    setMode(next: RoomMode, at: number) {
      if (mode === next) return
      mode = next
      modeStartedAt = at
      lightGain.gain.cancelScheduledValues(at)
      airGain.gain.cancelScheduledValues(at)
      if (next === 'idle') {
        idleElapsedMs = 0
        idleWaitMs = airClock.nextDelayMs()
        airGain.gain.cancelScheduledValues(at)
        airGain.gain.setTargetAtTime(AIR_LEVEL, at, 0.08)
        lightGain.gain.cancelScheduledValues(at)
        lightGain.gain.setTargetAtTime(LIGHT_LEVEL, at, 0.08)
        rumbleGain.gain.cancelScheduledValues(at)
        rumbleGain.gain.setTargetAtTime(0, at, 0.1)
        lightFilter.frequency.setTargetAtTime(1400, at, 0.1)
      }
    },
    tick(dtSec: number, at: number) {
      if (!running) return
      airFilter.frequency.setTargetAtTime(airCutoff.step(dtSec), at, 0.3)

      if (mode === 'crescendo') {
        const progress = Math.min(1, (at - modeStartedAt) / CRESCENDO_SEC)
        lightFilter.frequency.setTargetAtTime(1400 - progress * 1260, at, 0.05)
        lightGain.gain.setTargetAtTime(LIGHT_LEVEL * (1 - progress), at, 0.05)
        rumbleGain.gain.setTargetAtTime(0.22 * progress, at, 0.08)
        airGain.gain.setTargetAtTime(AIR_LEVEL * (1 - progress * 0.45), at, 0.08)
        return
      }

      if (mode === 'severe') {
        const elapsed = Math.max(0, at - modeStartedAt)
        const brightness = flickerBrightness((elapsed % FLICKER_PERIOD_SEC) / FLICKER_PERIOD_SEC)
        const blackout = isBlackout((elapsed % BLACKOUT_PERIOD_SEC) / BLACKOUT_PERIOD_SEC)
        lightFreq.step(dtSec)
        lightFilter.frequency.setTargetAtTime(blackout ? 400 : 700 + brightness * 900, at, 0.03)
        lightGain.gain.setTargetAtTime(blackout ? 0 : LIGHT_LEVEL * (0.45 + brightness), at, 0.02)
        airGain.gain.setTargetAtTime(blackout ? 0 : AIR_LEVEL, at, 0.03)
        return
      }

      lightFilter.frequency.setTargetAtTime(lightFreq.step(dtSec), at, 0.25)
      idleElapsedMs += dtSec * 1000
      if (idleElapsedMs >= idleWaitMs) {
        idleElapsedMs = 0
        idleWaitMs = airClock.nextDelayMs()
        lightGain.gain.cancelScheduledValues(at)
        scheduleDips(at)
      }
    },
  }
}
