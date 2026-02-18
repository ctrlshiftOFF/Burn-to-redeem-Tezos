import type { NFTToken } from '@/context/tezos-context'
import type { CampaignData } from '@/lib/factory'

export interface CampaignProps {
  campaignId: number
  campaignData: CampaignData
  burnTokens: NFTToken[]
  rewardToken: NFTToken
  redeemCredits: number
  onBurn: (tokenIds: string[]) => Promise<void>
  onRedeem: () => Promise<void>
  onRefresh?: () => void
}
