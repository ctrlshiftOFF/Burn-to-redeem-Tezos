import { describe, expect, it } from 'vitest'
import {
  aggregateRedeemMetrics,
  buildCreationFeeMap,
  parseRedeemParameter,
} from '@/lib/campaign-revenue'

describe('parseRedeemParameter', () => {
  it('parses campaign_id and quantity from decoded object', () => {
    expect(parseRedeemParameter({ campaign_id: '12', quantity: '3' })).toEqual({
      campaignId: 12,
      quantity: 3,
    })
  })

  it('parses nested int-like records and defaults quantity to 1', () => {
    expect(
      parseRedeemParameter({
        payload: { campaign_id: { int: '7' } },
      }),
    ).toEqual({
      campaignId: 7,
      quantity: 1,
    })
  })
})

describe('buildCreationFeeMap', () => {
  it('maps create operation index to campaign id', () => {
    const map = buildCreationFeeMap([
      { id: 10, amountMutez: 500_000 },
      { id: 11, amountMutez: 1_000_000 },
    ])

    expect(map.get(0)).toBe(500_000)
    expect(map.get(1)).toBe(1_000_000)
    expect(map.get(2)).toBeUndefined()
  })
})

describe('aggregateRedeemMetrics', () => {
  it('aggregates creator/community/platform totals from payouts', () => {
    const metrics = aggregateRedeemMetrics(
      [
        { id: 1, amountMutez: 100, level: 1, counter: 1, campaignId: 0, quantity: 2 },
        { id: 2, amountMutez: 100, level: 1, counter: 2, campaignId: 0, quantity: 1 },
      ],
      new Map([
        ['1:1', { totalMutez: 100, byTarget: { creator: 20, community: 30 } }],
        ['1:2', { totalMutez: 100, byTarget: { community: 25 } }],
      ]),
      'creator',
      'community',
    )

    expect(metrics.redeemTxCount).toBe(2)
    expect(metrics.rewardsRedeemed).toBe(3)
    expect(metrics.fees.totalMutez).toBe(200)
    expect(metrics.fees.creatorMutez).toBe(20)
    expect(metrics.fees.communityMutez).toBe(55)
    expect(metrics.fees.platformMutez).toBe(125)
  })

  it('reconciles payout gaps back into platform bucket', () => {
    const metrics = aggregateRedeemMetrics(
      [{ id: 1, amountMutez: 100, level: 4, counter: 8, campaignId: 0, quantity: 1 }],
      new Map([['4:8', { totalMutez: 80, byTarget: { creator: 10, community: 10 } }]]),
      'creator',
      'community',
    )

    expect(metrics.fees.totalMutez).toBe(100)
    expect(metrics.fees.creatorMutez).toBe(10)
    expect(metrics.fees.communityMutez).toBe(10)
    expect(metrics.fees.platformMutez).toBe(80)
  })
})
