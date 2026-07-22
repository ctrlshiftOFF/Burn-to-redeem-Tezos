import { describe, it, expect } from 'vitest'
import {
  MAX_REDEEM_QUANTITY,
  computePerAddressRemaining,
  computeGlobalRemaining,
  computeRewardsRemaining,
  computeMaxRedeemable,
} from './redeem-math'

describe('computePerAddressRemaining', () => {
  it('returns Infinity when there is no cap', () => {
    expect(computePerAddressRemaining(0, 5)).toBe(Infinity)
  })
  it('returns the remaining redeems, clamped at 0', () => {
    expect(computePerAddressRemaining(3, 1)).toBe(2)
    expect(computePerAddressRemaining(3, 5)).toBe(0)
  })
})

describe('computeGlobalRemaining', () => {
  it('returns Infinity when there is no global cap', () => {
    expect(computeGlobalRemaining(0, 100)).toBe(Infinity)
  })
  it('returns remaining global redeems, clamped at 0', () => {
    expect(computeGlobalRemaining(10, 4)).toBe(6)
    expect(computeGlobalRemaining(10, 12)).toBe(0)
  })
})

describe('computeRewardsRemaining', () => {
  it('floors balance / reward amount', () => {
    expect(computeRewardsRemaining(10, 3)).toBe(3)
    expect(computeRewardsRemaining(9, 3)).toBe(3)
    expect(computeRewardsRemaining(2, 3)).toBe(0)
  })
  it('treats a zero reward amount as 1 to avoid division by zero', () => {
    expect(computeRewardsRemaining(5, 0)).toBe(5)
  })
})

describe('computeMaxRedeemable', () => {
  const base = {
    redeemCredits: 100,
    creditsPerRedeem: 1,
    perAddressRemaining: Infinity,
    globalRemaining: Infinity,
    rewardsRemaining: 100,
  }

  it('is capped by the on-chain per-transaction maximum', () => {
    expect(computeMaxRedeemable(base)).toBe(MAX_REDEEM_QUANTITY)
  })

  it('respects a lower admin maxRedeemQuantity', () => {
    expect(computeMaxRedeemable({ ...base, maxRedeemQuantity: 5 })).toBe(5)
  })

  it('is limited by available credits', () => {
    expect(computeMaxRedeemable({ ...base, redeemCredits: 6, creditsPerRedeem: 2 })).toBe(3)
  })

  it('respects the per-address cap', () => {
    expect(computeMaxRedeemable({ ...base, perAddressRemaining: 2 })).toBe(2)
  })

  it('respects the reward stock', () => {
    expect(computeMaxRedeemable({ ...base, rewardsRemaining: 1 })).toBe(1)
  })

  it('returns 0 when there are no credits', () => {
    expect(computeMaxRedeemable({ ...base, redeemCredits: 0 })).toBe(0)
  })
})
