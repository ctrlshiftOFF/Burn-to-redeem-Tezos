import type { NFTToken } from '@/context/tezos-context'
import type { CampaignData, RedeemFeeSplit } from '@/lib/factory'

export interface CampaignProps {
  campaignId: number
  campaignData: CampaignData
  /** Global default fee used when creator fee is 0. */
  redeemDefaultFeeMutez?: number
  /** Platform surcharge per-thousand of creator fee when creator fee is above 0. */
  redeemPlatformSurchargePerThousand?: number
  /** Custom-fee split. Required to show the redeem confirm payout when the creator fee is above 0. */
  redeemFeeSplit?: RedeemFeeSplit | null
  /** Community share of the default fee. Required to show the payout when the creator fee is 0. */
  redeemMinFeeCommunityPerThousand?: number | null
  burnTokens: NFTToken[]
  rewardToken: NFTToken
  redeemCredits: number
  userRedeems: number
  onBurn: (burns: { tokenId: string; amount: number }[]) => Promise<void>
  onRedeem: (quantity: number) => Promise<void>
  onRefresh?: () => void
  /** Local wizard preview — same UI as /burn/[id] but no on-chain actions. */
  isPreview?: boolean
  /**
   * Compact in-wizard landing preview (step 5).
   * Hides per-address / redeems-per-wallet status lines and schedule lines
   * until the public page surfaces them in the product UI.
   */
  wizardStepPreview?: boolean
}
