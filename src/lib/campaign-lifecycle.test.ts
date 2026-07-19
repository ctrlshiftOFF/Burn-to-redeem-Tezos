import { describe, expect, it } from 'vitest'
import {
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
    ended_at: null,
    redeem_fee: 0,
    creatorGetsSplit: false,
    ...overrides,
  }
}

describe('getCampaignLifecycleStatus', () => {
  const now = new Date('2026-06-15T12:00:00.000Z')

  it('returns closed when ended_at is set', () => {
    expect(
      getCampaignLifecycleStatus(
        base({ ended_at: '2026-06-01T00:00:00.000Z' }),
        now,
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

  it('returns grace after end_time but before ended_at', () => {
    expect(
      getCampaignLifecycleStatus(
        base({ end_time: '2026-06-10T00:00:00.000Z' }),
        now,
      ),
    ).toBe('grace')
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

  it('is true only for live campaigns', () => {
    expect(canRedeemInCampaign(base(), now)).toBe(true)
    expect(
      canRedeemInCampaign(base({ start_time: '2026-07-01T00:00:00.000Z' }), now),
    ).toBe(false)
    expect(
      canRedeemInCampaign(base({ end_time: '2026-06-10T00:00:00.000Z' }), now),
    ).toBe(false)
  })
})
