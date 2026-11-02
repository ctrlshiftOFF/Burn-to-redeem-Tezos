import { describe, expect, it } from 'vitest'
import { computeRedeemConfirmPayout, computeRedeemPayoutMutez } from '@/lib/factory'

const customSplit = { community: 200, creator: 750, platform: 50 }

describe('computeRedeemPayoutMutez', () => {
  it('splits a custom fee and adds the capped platform toll to the platform share', () => {
    expect(
      computeRedeemPayoutMutez({
        creatorFeeMutez: 50_000_000,
        quantity: 1,
        defaultFeeMutez: 5_000_000,
        platformSurchargePerThousand: 200,
        customSplit,
        minFeeCommunityPerThousand: 200,
      }),
    ).toEqual({
      totalMutez: 55_000_000,
      creatorMutez: 37_500_000,
      communityMutez: 10_000_000,
      platformMutez: 7_500_000,
    })
  })

  it('charges the default fee once when the creator fee is 0', () => {
    expect(
      computeRedeemPayoutMutez({
        creatorFeeMutez: 0,
        quantity: 3,
        defaultFeeMutez: 5_000_000,
        platformSurchargePerThousand: 200,
        customSplit,
        minFeeCommunityPerThousand: 200,
      }),
    ).toEqual({
      totalMutez: 5_000_000,
      creatorMutez: 0,
      communityMutez: 1_000_000,
      platformMutez: 4_000_000,
    })
  })

  it('scales the creator fee with quantity and charges the toll once', () => {
    const payout = computeRedeemPayoutMutez({
      creatorFeeMutez: 10_000_000,
      quantity: 2,
      defaultFeeMutez: 5_000_000,
      platformSurchargePerThousand: 200,
      customSplit,
      minFeeCommunityPerThousand: 200,
    })
    expect(payout).toEqual({
      totalMutez: 22_000_000,
      creatorMutez: 15_000_000,
      communityMutez: 4_000_000,
      platformMutez: 3_000_000,
    })
  })

  it('gives the split remainder to the platform', () => {
    const payout = computeRedeemPayoutMutez({
      creatorFeeMutez: 1_000,
      quantity: 1,
      defaultFeeMutez: 0,
      platformSurchargePerThousand: 0,
      customSplit: { community: 333, creator: 333, platform: 333 },
      minFeeCommunityPerThousand: 0,
    })
    expect(payout.creatorMutez + payout.communityMutez + payout.platformMutez).toBe(
      payout.totalMutez,
    )
    expect(payout.platformMutez).toBe(334)
  })
})

describe('computeRedeemConfirmPayout', () => {
  it('hides the split until the matching factory rates are known', () => {
    expect(
      computeRedeemConfirmPayout({
        creatorFeeMutez: 1_000_000,
        quantity: 1,
        defaultFeeMutez: 0,
        platformSurchargePerThousand: 0,
        customSplit: null,
        minFeeCommunityPerThousand: 200,
      }),
    ).toBeNull()

    expect(
      computeRedeemConfirmPayout({
        creatorFeeMutez: 0,
        quantity: 1,
        defaultFeeMutez: 5_000_000,
        platformSurchargePerThousand: 0,
        customSplit,
        minFeeCommunityPerThousand: null,
      }),
    ).toBeNull()
  })
})
