/**
 * STATUS command formatter — an honest read of campaign + wallet + session.
 *
 * Pure: takes a snapshot of the current state and returns the lines to print.
 * `STATUS` prints the in-memory snapshot; `STATUS REFRESH` (handled in
 * terminal-commands) triggers an on-chain reload first, then prints fresh data.
 *
 * FACTORY_ADDRESS is read from env directly here (instead of importing the
 * factory module) to keep this module free of heavy Taquito imports, so it
 * stays portable and unit-testable.
 */

import type { CampaignProps } from '@/lib/burn-redeem-types'
import {
  campaignLifecycleLabel,
  getCampaignLifecycleStatus,
} from '@/lib/campaign-lifecycle'
import { getRpcUrl } from '@/lib/objkt-endpoint'

const FACTORY_ADDRESS = process.env.NEXT_PUBLIC_FACTORY_ADDRESS ?? ''

export interface StatusInput {
  campaign: CampaignProps | null
  isCampaignMode: boolean
  userAddress: string | null
  isConnected: boolean
  redeemCredits: number
  maxRedeemable: number
  redeemCount: number
  redeemsRemaining: number
  effectiveBurnTokensCount: number
  hasRewardAvailable: boolean
}

function shortAddress(addr: string): string {
  if (addr.length <= 12) return addr
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`
}

function formatCap(n: number): string {
  return Number.isFinite(n) ? String(n) : '∞'
}

/** Human label for the active network, derived from the configured RPC URL. */
export function networkLabel(): string {
  const rpc = getRpcUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL).toLowerCase()
  if (rpc.includes('shadownet')) return 'shadownet'
  if (rpc.includes('mainnet')) return 'mainnet'
  if (rpc.includes('ghostnet')) return 'ghostnet'
  if (rpc.includes('teztnets')) return 'testnet'
  return 'custom'
}

/** Build the STATUS lines for the terminal. One entry per line printed. */
export function buildStatusLines(input: StatusInput): string[] {
  const { campaign } = input
  if (!campaign?.campaignData) return ['No campaign loaded']

  const d = campaign.campaignData
  const burnTokenNameById = new Map(
    (campaign.burnTokens ?? []).map(token => [String(token.id), (token.name || '').trim()]),
  )
  const label = (tokenId: string) => burnTokenNameById.get(String(tokenId)) || 'Unknown token'

  const lifecycleStatus = getCampaignLifecycleStatus(d)
  const lines: string[] = [
    `CAMPAIGN #${campaign.campaignId}`,
    `Status: ${campaignLifecycleLabel(lifecycleStatus)}`,
    `Network: ${networkLabel()}`,
    `Factory contract: ${FACTORY_ADDRESS || 'not configured'}`,
    `Campaign creator: ${d.creator}`,
    input.isConnected && input.userAddress
      ? `Wallet: ${shortAddress(input.userAddress)}`
      : 'Wallet: not connected',
    `Burn tokens: ${d.burn_token_ids.length ? d.burn_token_ids.map(id => label(String(id))).join(', ') : 'all'}`,
  ]

  const burnMap = Object.entries(d.burn_amount_by_token_id ?? {})
  if (burnMap.length) {
    lines.push(`Burn amounts: ${burnMap.map(([k, v]) => `${label(k)}: ${v}`).join(', ')}`)
  }

  lines.push(`Credits per redeem: ${d.credits_per_redeem}`)
  const rewardDisplayName =
    (campaign.rewardToken.name || '').trim() || `Token #${d.reward_token_id}`
  lines.push(`Reward: ${rewardDisplayName} x${d.reward_amount}`)
  lines.push(`Balance: ${d.reward_balance} | Redeems: ${d.total_redeems}/${d.total_max || '∞'}`)
  lines.push(`Per address max: ${d.per_address_max || '∞'}`)

  if (input.isCampaignMode) {
    lines.push(`Your credits: ${input.redeemCredits}`)
    lines.push(`Eligible tokens in wallet: ${input.effectiveBurnTokensCount}`)
    lines.push(`Redeems left (wallet): ${formatCap(input.redeemsRemaining)}`)
    lines.push(`Max redeem now: ${input.maxRedeemable}`)
    lines.push(`Batch size: ${input.redeemCount}`)
  }

  if (d.start_time) lines.push(`Start: ${d.start_time}`)
  if (d.end_time) lines.push(`End: ${d.end_time}`)
  if (d.ended_at) lines.push(`Closed: ${d.ended_at}`)

  return lines
}
