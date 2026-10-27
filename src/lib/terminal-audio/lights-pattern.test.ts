import { describe, expect, it } from 'vitest'
import { flickerBrightness, isBlackout } from './lights-pattern'

describe('flickerBrightness', () => {
  it('holds the latest keyframe, matching steps(1)', () => {
    expect(flickerBrightness(0)).toBe(1)
    expect(flickerBrightness(0.05)).toBe(0.95)
    expect(flickerBrightness(0.72)).toBe(0.85)
    expect(flickerBrightness(0.9)).toBe(0.96)
  })
})

describe('isBlackout', () => {
  it('is true only inside the four overlay windows', () => {
    expect(isBlackout(0.2)).toBe(true)
    expect(isBlackout(0.19)).toBe(true)
    expect(isBlackout(0.22)).toBe(false)
    expect(isBlackout(0.4)).toBe(true)
    expect(isBlackout(0.6)).toBe(true)
    expect(isBlackout(0.8)).toBe(true)
    expect(isBlackout(0.5)).toBe(false)
  })
})
