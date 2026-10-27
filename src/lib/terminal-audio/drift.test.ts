import { describe, expect, it } from 'vitest'
import { createIrregularClock, createRandomWalk, pickGlitchVariant } from './drift'

describe('createRandomWalk', () => {
  it('moves toward the target no faster than the slew', () => {
    const walk = createRandomWalk({
      min: 0,
      max: 10,
      slewPerSec: 2,
      initial: 10,
      retargetMinSec: 100,
      retargetMaxSec: 100,
      random: () => 0,
    })
    expect(walk.step(1)).toBeCloseTo(8)
    expect(walk.step(1)).toBeCloseTo(6)
  })

  it('does not jump to a new target in one step', () => {
    const walk = createRandomWalk({
      min: 0,
      max: 100,
      slewPerSec: 5,
      initial: 0,
      retargetMinSec: 100,
      retargetMaxSec: 100,
      random: () => 1,
    })
    expect(walk.step(1)).toBeCloseTo(5)
    expect(walk.peek()).toBeLessThan(100)
  })
})

describe('createIrregularClock', () => {
  it('stays inside the configured window', () => {
    const clock = createIrregularClock({ minMs: 6000, maxMs: 18000, random: () => 0.5 })
    expect(clock.nextDelayMs()).toBe(12000)
    const edge = createIrregularClock({ minMs: 6000, maxMs: 18000, random: () => 0 })
    expect(edge.nextDelayMs()).toBe(6000)
  })
})

describe('pickGlitchVariant', () => {
  it('maps the random roll onto the variant list', () => {
    expect(pickGlitchVariant(() => 0)).toBe('hold')
    expect(pickGlitchVariant(() => 0.99)).toBe('buzz')
  })
})
