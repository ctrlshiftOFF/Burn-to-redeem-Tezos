import type { CampaignLifecycleStatus } from '@/lib/campaign-lifecycle'

export interface CampaignRevenueResponse {
  campaignId: number
  rewardBalance: number
  totalRedeems: number
  redeemTxCount: number
  rewardsRedeemed: number
  /** Legacy field kept for compatibility (same as redeemCreatorFeeMutez). */
  redeemFeeMutez: number
  /** Creator-defined fee per redeemed unit (0 means default fee path). */
  redeemCreatorFeeMutez: number
  /** Global default fee charged when creator fee is 0. */
  redeemDefaultFeeMutez: number
  /** Platform surcharge per thousand of creator fee when creator fee > 0. */
  redeemPlatformSurchargePerThousand: number
  /** Collector total for one redeem tx at quantity = 1 under current config. */
  collectorCostAtQuantityOneMutez: number
  creatorGetsSplit: boolean
  fees: {
    totalMutez: number
    creatorMutez: number
    communityMutez: number
    platformMutez: number
  }
  creationFeeMutez: number
  lifecycleStatus: CampaignLifecycleStatus
  source: 'tzkt'
  computedAt: string
}

export interface AdminRevenueTotals {
  feesTotalMutez: number
  feesCreatorMutez: number
  feesCommunityMutez: number
  feesPlatformMutez: number
  creationFeesMutez: number
  redeemTxCount: number
  rewardsRedeemed: number
}

export interface AdminRevenueResponse {
  campaigns: CampaignRevenueResponse[]
  totals: AdminRevenueTotals
  source: 'tzkt'
  computedAt: string
}
