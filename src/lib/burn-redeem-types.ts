import type { NFTToken } from '@/context/tezos-context'
import type { CampaignData } from '@/lib/factory'

export interface CampaignProps {
  campaignId: number
  campaignData: CampaignData
  burnTokens: NFTToken[]
  rewardToken: NFTToken
  redeemCredits: number
  userRedeems: number
  onBurn: (burns: { tokenId: string; amount: number }[]) => Promise<void>
  onRedeem: (quantity: number) => Promise<void>
  onRefresh?: () => void
  /** Local wizard preview — same UI as /burn/[id] but no on-chain actions. */
  isPreview?: boolean
}
