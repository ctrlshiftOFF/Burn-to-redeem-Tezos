import { describe, expect, it } from 'vitest'
import {
  burnClosedMessage,
  canBurnInCampaign,
  canRedeemInCampaign,
  getCampaignLifecycleStatus,
  GRACE_PERIOD_SECONDS,
} from '@/lib/campaign-lifecycle'
import type { CampaignData } from '@/lib/factory'

function base(overrides: Partial<CampaignData> = {}): CampaignData {
  return {
    creator: 'tz1test',
    name: 'Test',
    slug_base: 'test',
    slug: 'test-id0',
    burn_token_contract: 'KT1burn',
    burn_token_ids: [0],
    burn_amount_by_token_id: { 0: 1 },
    credits_per_redeem: 1,
    reward_token_contract: 'KT1reward',
    reward_token_id: 0,
    reward_amount: 1,
    reward_balance: 10,
    start_time: null,
    end_time: null,
    total_max: 0,
    per_address_max: 0,
    total_redeems: 0,
    credits_outstanding: 0,
    ended_at: null,
    redeem_fee: 0,
    creatorGetsSplit: false,
    ...overrides,
  }
}

describe('getCampaignLifecycleStatus', () => {
  const now = new Date('2026-06-15T12:00:00.000Z')
  const grace = GRACE_PERIOD_SECONDS

  it('returns creator-grace when ended_at is inside grace and credits remain', () => {
    const endedAt = new Date(now.getTime() - 60_000).toISOString()
    expect(
      getCampaignLifecycleStatus(
        base({ ended_at: endedAt, credits_outstanding: 2 }),
        now,
        grace,
      ),
    ).toBe('creator-grace')
  })

  it('returns closed when creator grace has elapsed', () => {
    expect(
      getCampaignLifecycleStatus(
        base({
          ended_at: '2026-06-01T00:00:00.000Z',
          credits_outstanding: 4,
        }),
        now,
        grace,
      ),
    ).toBe('closed')
  })

  it('returns closed at the exact grace boundary', () => {
    const endedAt = new Date(now.getTime() - grace * 1000).toISOString()
    expect(
      getCampaignLifecycleStatus(
        base({ ended_at: endedAt, credits_outstanding: 1 }),
        now,
        grace,
      ),
    ).toBe('closed')
  })

  it('returns closed inside grace when no credits are outstanding', () => {
    const endedAt = new Date(now.getTime() - 60_000).toISOString()
    expect(
      getCampaignLifecycleStatus(
        base({ ended_at: endedAt, credits_outstanding: 0 }),
        now,
        grace,
      ),
    ).toBe('closed')
  })

  it('returns scheduled before start_time', () => {
    expect(
      getCampaignLifecycleStatus(
        base({ start_time: '2026-07-01T00:00:00.000Z' }),
        now,
      ),
    ).toBe('scheduled')
  })

  it('returns depleted when reward balance is below one redeem', () => {
    expect(
      getCampaignLifecycleStatus(base({ reward_balance: 0, reward_amount: 1 }), now),
    ).toBe('depleted')
  })

  it('returns ended-grace after natural end_time', () => {
    expect(
      getCampaignLifecycleStatus(
        base({ end_time: '2026-06-10T00:00:00.000Z' }),
        now,
      ),
    ).toBe('ended-grace')
  })

  it('returns live when open and stocked', () => {
    expect(getCampaignLifecycleStatus(base(), now)).toBe('live')
  })

  it('exports grace period matching the contract', () => {
    expect(GRACE_PERIOD_SECONDS).toBe(3 * 24 * 60 * 60)
  })
})

describe('canRedeemInCampaign', () => {
  const now = new Date('2026-06-15T12:00:00.000Z')

  it('is true for live and creator-grace, false after natural end or elapsed grace', () => {
    const insideGrace = new Date(now.getTime() - 60_000).toISOString()
    expect(canRedeemInCampaign(base(), now)).toBe(true)
    expect(
      canRedeemInCampaign(
        base({ ended_at: insideGrace, credits_outstanding: 1 }),
        now,
      ),
    ).toBe(true)
    expect(
      canRedeemInCampaign(base({ start_time: '2026-07-01T00:00:00.000Z' }), now),
    ).toBe(false)
    expect(
      canRedeemInCampaign(base({ end_time: '2026-06-10T00:00:00.000Z' }), now),
    ).toBe(false)
    expect(
      canRedeemInCampaign(
        base({
          ended_at: '2026-06-01T00:00:00.000Z',
          credits_outstanding: 3,
        }),
        now,
      ),
    ).toBe(false)
  })
})

describe('canBurnInCampaign', () => {
  const now = new Date('2026-06-15T12:00:00.000Z')

  it('is true only while the campaign is live', () => {
    const insideGrace = new Date(now.getTime() - 60_000).toISOString()
    expect(canBurnInCampaign(base(), now)).toBe(true)
    expect(
      canBurnInCampaign(
        base({ ended_at: insideGrace, credits_outstanding: 1 }),
        now,
      ),
    ).toBe(false)
    expect(
      canBurnInCampaign(base({ end_time: '2026-06-10T00:00:00.000Z' }), now),
    ).toBe(false)
    expect(
      burnClosedMessage(base({ ended_at: insideGrace, credits_outstanding: 1 }), now),
    ).toMatch(/BURN CLOSED/)
    expect(burnClosedMessage(base(), now)).toBeNull()
  })
})
