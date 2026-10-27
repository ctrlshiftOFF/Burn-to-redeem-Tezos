/**
 * Slow parameter motion for the terminal bed.
 * Periods and targets stay incommensurate so the room does not loop.
 */

export interface RandomWalk {
  peek(): number
  step(dtSec: number): number
}

export function createRandomWalk(options: {
  min: number
  max: number
  slewPerSec: number
  initial?: number
  retargetMinSec?: number
  retargetMaxSec?: number
  random?: () => number
}): RandomWalk {
  const random = options.random ?? Math.random
  const min = options.min
  const max = options.max
  const slew = Math.max(0, options.slewPerSec)
  const retargetMin = options.retargetMinSec ?? 2
  const retargetMax = options.retargetMaxSec ?? 6
  let value = options.initial ?? min + random() * (max - min)
  let target = min + random() * (max - min)
  let untilRetarget = retargetMin + random() * Math.max(0, retargetMax - retargetMin)

  return {
    peek() {
      return value
    },
    step(dtSec: number) {
      const dt = Math.max(0, dtSec)
      untilRetarget -= dt
      if (untilRetarget <= 0) {
        target = min + random() * (max - min)
        untilRetarget = retargetMin + random() * Math.max(0, retargetMax - retargetMin)
      }
      const maxStep = slew * dt
      const delta = target - value
      if (Math.abs(delta) <= maxStep) value = target
      else value += Math.sign(delta) * maxStep
      return value
    },
  }
}

export function createIrregularClock(options: {
  minMs: number
  maxMs: number
  random?: () => number
}): { nextDelayMs(): number } {
  const random = options.random ?? Math.random
  return {
    nextDelayMs() {
      return options.minMs + random() * (options.maxMs - options.minMs)
    },
  }
}

export const GLITCH_VARIANTS = ['hold', 'squeal', 'stutter', 'buzz'] as const

export type GlitchVariant = (typeof GLITCH_VARIANTS)[number]

export function pickGlitchVariant(random: () => number = Math.random): GlitchVariant {
  const index = Math.min(
    GLITCH_VARIANTS.length - 1,
    Math.floor(random() * GLITCH_VARIANTS.length),
  )
  return GLITCH_VARIANTS[index]
}
