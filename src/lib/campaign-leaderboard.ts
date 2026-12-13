import { TezosToolkit } from '@taquito/taquito'
import { GRACE_PERIOD_SECONDS, isCampaignClosed } from '@/lib/campaign-lifecycle'
import { FACTORY_ADDRESS, getCampaign, getCampaigns, getGracePeriod } from '@/lib/factory'
import {
  type AdminLeaderboardResponse,
  type LeaderboardCreatorRow,
  type LeaderboardParticipantRow,
} from '@/lib/campaign-leaderboard-types'
import { getTzktApiBaseUrl } from '@/lib/tzkt-endpoint'

const TZKT_PAGE_LIMIT = 1_000
const TZKT_MAX_PAGES = 200

interface TzktAddressRef {
  address?: string | null
}

interface TzktParameter {
  value?: unknown
}

interface TzktTransaction {
  sender?: TzktAddressRef
  parameter?: TzktParameter
}

interface ParsedActivityOperation {
  sender: string
  campaignId: number
  quantity: number
}

interface ParticipantAggregate {
  address: string
  burnTxCount: number
  redeemTxCount: number
  redeemQuantity: number
  campaignIds: Set<number>
}

interface CreatorAggregate {
  address: string
  campaignCount: number
  activeCampaignCount: number
  closedCampaignCount: number
  totalRedeems: number
  totalRewardBalance: number
}

function normalizeAddress(address: string | null | undefined): string {
  return (address ?? '').trim()
}

function toNumber(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  if (typeof value === 'string') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }
  if (value && typeof value === 'object' && 'int' in value) {
    const record = value as { int?: string | number }
    const parsed = Number(record.int)
    return Number.isFinite(parsed) ? parsed : 0
  }
  return 0
}

function findFieldNumber(value: unknown, fieldName: string): number | null {
  if (value == null) return null
  if (typeof value !== 'object') return null
  if (Array.isArray(value)) {
    for (const child of value) {
      const found = findFieldNumber(child, fieldName)
      if (found != null) return found
    }
    return null
  }

  const record = value as Record<string, unknown>
  if (fieldName in record) return toNumber(record[fieldName])

  for (const child of Object.values(record)) {
    const found = findFieldNumber(child, fieldName)
    if (found != null) return found
  }
  return null
}

function parseActivityOperation(row: TzktTransaction): ParsedActivityOperation | null {
  const sender = normalizeAddress(row.sender?.address)
  if (!sender) return null
  const campaignId = findFieldNumber(row.parameter?.value, 'campaign_id')
  if (campaignId == null) return null
  const quantity = Math.max(1, findFieldNumber(row.parameter?.value, 'quantity') ?? 1)
  return { sender, campaignId, quantity }
}

async function fetchTzktJson<T>(url: URL): Promise<T> {
  const response = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  })
  if (!response.ok) {
    throw new Error(`TzKT request failed (${response.status})`)
  }
  return (await response.json()) as T
}

async function fetchAllActivityOperations(params: URLSearchParams): Promise<ParsedActivityOperation[]> {
  const tzktBaseUrl = getTzktApiBaseUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL)
  const rows: ParsedActivityOperation[] = []

  for (let page = 0; page < TZKT_MAX_PAGES; page += 1) {
    const pageParams = new URLSearchParams(params)
    pageParams.set('limit', String(TZKT_PAGE_LIMIT))
    pageParams.set('offset', String(page * TZKT_PAGE_LIMIT))
    const url = new URL('/v1/operations/transactions', tzktBaseUrl)
    url.search = pageParams.toString()

    const chunk = await fetchTzktJson<TzktTransaction[]>(url)
    rows.push(
      ...chunk
        .map((row) => parseActivityOperation(row))
        .filter((row): row is ParsedActivityOperation => row !== null),
    )
    if (chunk.length < TZKT_PAGE_LIMIT) break
  }

  return rows
}

async function fetchBurnOperations(campaignId: number | null): Promise<ParsedActivityOperation[]> {
  if (!FACTORY_ADDRESS) return []
  const params = new URLSearchParams({
    target: FACTORY_ADDRESS,
    entrypoint: 'burn_batch',
    status: 'applied',
  })
  if (campaignId != null) params.set('parameter.campaign_id', String(campaignId))
  return fetchAllActivityOperations(params)
}

async function fetchRedeemOperations(campaignId: number | null): Promise<ParsedActivityOperation[]> {
  if (!FACTORY_ADDRESS) return []
  const params = new URLSearchParams({
    target: FACTORY_ADDRESS,
    entrypoint: 'redeem',
    status: 'applied',
  })
  if (campaignId != null) params.set('parameter.campaign_id', String(campaignId))
  return fetchAllActivityOperations(params)
}

function buildParticipantRows(
  burnOperations: ParsedActivityOperation[],
  redeemOperations: ParsedActivityOperation[],
): LeaderboardParticipantRow[] {
  const byAddress = new Map<string, ParticipantAggregate>()

  function getOrCreate(address: string): ParticipantAggregate {
    const existing = byAddress.get(address)
    if (existing) return existing
    const next: ParticipantAggregate = {
      address,
      burnTxCount: 0,
      redeemTxCount: 0,
      redeemQuantity: 0,
      campaignIds: new Set<number>(),
    }
    byAddress.set(address, next)
    return next
  }

  for (const op of burnOperations) {
    const aggregate = getOrCreate(op.sender)
    aggregate.burnTxCount += 1
    aggregate.campaignIds.add(op.campaignId)
  }

  for (const op of redeemOperations) {
    const aggregate = getOrCreate(op.sender)
    aggregate.redeemTxCount += 1
    aggregate.redeemQuantity += op.quantity
    aggregate.campaignIds.add(op.campaignId)
  }

  return Array.from(byAddress.values())
    .map<LeaderboardParticipantRow>((entry) => ({
      address: entry.address,
      burnTxCount: entry.burnTxCount,
      redeemTxCount: entry.redeemTxCount,
      redeemQuantity: entry.redeemQuantity,
      campaignCount: entry.campaignIds.size,
      activityScore: entry.burnTxCount + entry.redeemTxCount,
    }))
    .sort((a, b) => {
      if (b.activityScore !== a.activityScore) return b.activityScore - a.activityScore
      if (b.redeemQuantity !== a.redeemQuantity) return b.redeemQuantity - a.redeemQuantity
      return b.campaignCount - a.campaignCount
    })
}

function buildCreatorRows(
  campaigns: Awaited<ReturnType<typeof getCampaigns>>,
  gracePeriodSeconds: number,
): LeaderboardCreatorRow[] {
  const byCreator = new Map<string, CreatorAggregate>()

  for (const row of campaigns) {
    const creator = normalizeAddress(row.data.creator)
    if (!creator) continue

    const existing = byCreator.get(creator) ?? {
      address: creator,
      campaignCount: 0,
      activeCampaignCount: 0,
      closedCampaignCount: 0,
      totalRedeems: 0,
      totalRewardBalance: 0,
    }

    existing.campaignCount += 1
    if (isCampaignClosed(row.data, new Date(), gracePeriodSeconds)) existing.closedCampaignCount += 1
    else existing.activeCampaignCount += 1
    existing.totalRedeems += row.data.total_redeems
    existing.totalRewardBalance += row.data.reward_balance
    byCreator.set(creator, existing)
  }

  return Array.from(byCreator.values())
    .map<LeaderboardCreatorRow>((entry) => ({
      address: entry.address,
      campaignCount: entry.campaignCount,
      activeCampaignCount: entry.activeCampaignCount,
      closedCampaignCount: entry.closedCampaignCount,
      totalRedeems: entry.totalRedeems,
      totalRewardBalance: entry.totalRewardBalance,
    }))
    .sort((a, b) => {
      if (b.totalRedeems !== a.totalRedeems) return b.totalRedeems - a.totalRedeems
      if (b.campaignCount !== a.campaignCount) return b.campaignCount - a.campaignCount
      return b.activeCampaignCount - a.activeCampaignCount
    })
}

function toCampaignIdFilter(campaignId: number | null | undefined): number | null {
  if (campaignId == null) return null
  if (!Number.isInteger(campaignId) || campaignId < 0) return null
  return campaignId
}

export async function getAdminLeaderboard(
  tezos: TezosToolkit,
  options?: { campaignId?: number | null; participantLimit?: number; creatorLimit?: number },
): Promise<AdminLeaderboardResponse> {
  if (!FACTORY_ADDRESS) {
    throw new Error('Factory address not configured (NEXT_PUBLIC_FACTORY_ADDRESS)')
  }

  const campaignId = toCampaignIdFilter(options?.campaignId ?? null)
  const participantLimit = options?.participantLimit && options.participantLimit > 0
    ? Math.min(200, options.participantLimit)
    : 50
  const creatorLimit = options?.creatorLimit && options.creatorLimit > 0
    ? Math.min(200, options.creatorLimit)
    : 50

  const [campaigns, gracePeriodSeconds] = await Promise.all([
    getCampaigns(tezos),
    getGracePeriod(tezos).catch(() => GRACE_PERIOD_SECONDS),
  ])
  const filteredCampaigns =
    campaignId == null ? campaigns : campaigns.filter((row) => row.campaignId === campaignId)

  const [burnOperations, redeemOperations, scopeCampaign] = await Promise.all([
    fetchBurnOperations(campaignId),
    fetchRedeemOperations(campaignId),
    campaignId == null ? Promise.resolve(null) : getCampaign(tezos, campaignId),
  ])

  const participantRows = buildParticipantRows(burnOperations, redeemOperations)
  const creatorRows = buildCreatorRows(filteredCampaigns, gracePeriodSeconds)
  const participants = participantRows.slice(0, participantLimit)
  const creators = creatorRows.slice(0, creatorLimit)
  const redeemQuantity = redeemOperations.reduce((sum, row) => sum + row.quantity, 0)

  return {
    participants,
    creators,
    totals: {
      burnTxCount: burnOperations.length,
      redeemTxCount: redeemOperations.length,
      redeemQuantity,
      participantCount: participantRows.length,
      creatorCount: creatorRows.length,
    },
    scope: {
      campaignId,
      campaignName: scopeCampaign?.name?.trim() || null,
    },
    source: 'tzkt',
    computedAt: new Date().toISOString(),
  }
}
