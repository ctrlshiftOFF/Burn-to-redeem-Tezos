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

/** STATUS line: uppercase label, original-case value (addresses stay intact). */
function titled(label: string, value: string): string {
  return `${label.toUpperCase()}: ${value}`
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
  const campaignName = (d.name || '').trim().toUpperCase()
  const campaignTitle = campaignName
    ? `CAMPAIGN #${campaign.campaignId}: ${campaignName}`
    : `CAMPAIGN #${campaign.campaignId}`
  const lines: string[] = [
    campaignTitle,
    titled('Status', campaignLifecycleLabel(lifecycleStatus)),
    titled('Network', networkLabel()),
    titled('Factory contract', FACTORY_ADDRESS || 'not configured'),
    titled('Campaign creator', d.creator),
    input.isConnected && input.userAddress
      ? titled('Wallet', shortAddress(input.userAddress))
      : titled('Wallet', 'not connected'),
    titled(
      'Burn tokens',
      d.burn_token_ids.length ? d.burn_token_ids.map(id => label(String(id))).join(', ') : 'all',
    ),
  ]

  const burnMap = Object.entries(d.burn_amount_by_token_id ?? {})
  if (burnMap.length) {
    lines.push(titled('Burn amounts', burnMap.map(([k, v]) => `${label(k)}: ${v}`).join(', ')))
  }

  lines.push(titled('Credits per redeem', String(d.credits_per_redeem)))
  const rewardDisplayName =
    (campaign.rewardToken.name || '').trim() || `Token #${d.reward_token_id}`
  lines.push(titled('Reward', `${rewardDisplayName} x${d.reward_amount}`))
  lines.push(titled('Balance', `${d.reward_balance} | Redeems: ${d.total_redeems}/${d.total_max || '∞'}`))

  const wizardStepPreview = !!campaign.wizardStepPreview
  if (!wizardStepPreview) {
    lines.push(titled('Per address max', String(d.per_address_max || '∞')))
  }

  if (input.isCampaignMode) {
    lines.push(titled('Your credits', String(input.redeemCredits)))
    lines.push(titled('Eligible tokens in wallet', String(input.effectiveBurnTokensCount)))
    if (!wizardStepPreview) {
      lines.push(titled('Redeems left (wallet)', formatCap(input.redeemsRemaining)))
    }
    lines.push(titled('Max redeem now', String(input.maxRedeemable)))
    lines.push(titled('Batch size', String(input.redeemCount)))
  }

  if (!wizardStepPreview) {
    if (d.start_time) lines.push(titled('Start', d.start_time))
    if (d.end_time) lines.push(titled('End', d.end_time))
    if (d.ended_at) lines.push(titled('Closed', d.ended_at))
  }

  return lines
}
