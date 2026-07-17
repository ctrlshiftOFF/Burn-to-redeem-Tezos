import type { CampaignLifecycleStatus } from '@/lib/campaign-lifecycle'

export interface CampaignRevenueResponse {
  campaignId: number
  rewardBalance: number
  totalRedeems: number
  redeemTxCount: number
  rewardsRedeemed: number
  redeemFeeMutez: number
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
