export interface LeaderboardParticipantRow {
  address: string
  burnTxCount: number
  redeemTxCount: number
  redeemQuantity: number
  campaignCount: number
  activityScore: number
}

export interface LeaderboardCreatorRow {
  address: string
  campaignCount: number
  activeCampaignCount: number
  closedCampaignCount: number
  totalRedeems: number
  totalRewardBalance: number
}

export interface AdminLeaderboardTotals {
  burnTxCount: number
  redeemTxCount: number
  redeemQuantity: number
  participantCount: number
  creatorCount: number
}

export interface AdminLeaderboardScope {
  campaignId: number | null
  campaignName: string | null
}

export interface AdminLeaderboardResponse {
  participants: LeaderboardParticipantRow[]
  creators: LeaderboardCreatorRow[]
  totals: AdminLeaderboardTotals
  scope: AdminLeaderboardScope
  source: 'tzkt'
  computedAt: string
}
