import { TezosToolkit } from '@taquito/taquito'
import { getCampaignLifecycleStatus, GRACE_PERIOD_SECONDS } from '@/lib/campaign-lifecycle'
import {
  FACTORY_ADDRESS,
  computeRedeemAmountMutez,
  getCampaign,
  getCampaigns,
  getGracePeriod,
  getRedeemFeeDefault,
  getRedeemPlatformSurcharge,
  getFactoryWallets,
  type CampaignData,
} from '@/lib/factory'
import {
  type AdminRevenueTotals,
  type CampaignRevenueResponse,
} from '@/lib/campaign-revenue-types'
import { getTzktApiBaseUrl } from '@/lib/tzkt-endpoint'

const TZKT_PAGE_LIMIT = 1_000
const TZKT_MAX_PAGES = 200
const PAYOUT_FETCH_BATCH_SIZE = 8

interface TzktAddressRef {
  address?: string | null
}

interface TzktParameter {
  value?: unknown
}

interface TzktTransaction {
  id?: number | string
  amount?: number | string
  level?: number | string
  counter?: number | string
  timestamp?: string
  parameter?: TzktParameter
  sender?: TzktAddressRef
  target?: TzktAddressRef
}

interface ParsedRedeemOperation {
  id: number
  amountMutez: number
  level: number
  counter: number
  campaignId: number
  quantity: number
  timestamp?: string
}

interface ParsedCreateOperation {
  id: number
  amountMutez: number
}

interface PayoutSummary {
  totalMutez: number
  byTarget: Record<string, number>
}

interface AggregateRedeemMetricsResult {
  redeemTxCount: number
  rewardsRedeemed: number
  fees: {
    totalMutez: number
    creatorMutez: number
    communityMutez: number
    platformMutez: number
  }
}

function normalizeAddress(address: string | null | undefined): string {
  return (address ?? '').trim().toLowerCase()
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

export function parseRedeemParameter(value: unknown): {
  campaignId: number | null
  quantity: number
} {
  const campaignId = findFieldNumber(value, 'campaign_id')
  const quantity = Math.max(1, findFieldNumber(value, 'quantity') ?? 1)
  return { campaignId, quantity }
}

function operationGroupKey(level: number, counter: number): string {
  return `${level}:${counter}`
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

async function fetchAllTransactions(
  tzktBaseUrl: string,
  baseParams: URLSearchParams,
): Promise<TzktTransaction[]> {
  const rows: TzktTransaction[] = []
  for (let page = 0; page < TZKT_MAX_PAGES; page += 1) {
    const params = new URLSearchParams(baseParams)
    params.set('limit', String(TZKT_PAGE_LIMIT))
    params.set('offset', String(page * TZKT_PAGE_LIMIT))

    const url = new URL('/v1/operations/transactions', tzktBaseUrl)
    url.search = params.toString()

    const chunk = await fetchTzktJson<TzktTransaction[]>(url)
    rows.push(...chunk)
    if (chunk.length < TZKT_PAGE_LIMIT) break
  }
  return rows
}

function parseRedeemOperation(
  row: TzktTransaction,
  campaignIdFilter?: number,
): ParsedRedeemOperation | null {
  const parsedId = toNumber(row.id)
  const parsedAmount = Math.max(0, toNumber(row.amount))
  const parsedLevel = toNumber(row.level)
  const parsedCounter = toNumber(row.counter)

  const parsedParameter = parseRedeemParameter(row.parameter?.value)
  const campaignId = parsedParameter.campaignId ?? campaignIdFilter ?? null
  if (campaignId == null) return null

  return {
    id: parsedId,
    amountMutez: parsedAmount,
    level: parsedLevel,
    counter: parsedCounter,
    campaignId,
    quantity: parsedParameter.quantity,
    timestamp: typeof row.timestamp === 'string' ? row.timestamp : undefined,
  }
}

function utcDayKey(value: string | undefined): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString().slice(0, 10)
}

function addUtcDays(day: string, count: number): string {
  const [year, month, date] = day.split('-').map(Number)
  const next = new Date(Date.UTC(year, (month ?? 1) - 1, (date ?? 1) + count))
  return next.toISOString().slice(0, 10)
}

/** Quantity redeemed per UTC day, from the first redeem through `now`. */
export function buildRedeemDailySeries(
  operations: { timestamp?: string; quantity: number }[],
  now: Date = new Date(),
): { date: string; quantity: number }[] {
  const byDay = new Map<string, number>()
  for (const operation of operations) {
    const day = utcDayKey(operation.timestamp)
    if (!day) continue
    byDay.set(day, (byDay.get(day) ?? 0) + Math.max(0, operation.quantity))
  }
  if (byDay.size === 0) return []

  const start = [...byDay.keys()].sort()[0]
  const today = utcDayKey(now.toISOString()) ?? start
  const end = today >= start ? today : start
  const points: { date: string; quantity: number }[] = []
  for (let day = start; day <= end && points.length < 4000; day = addUtcDays(day, 1)) {
    points.push({ date: day, quantity: byDay.get(day) ?? 0 })
  }
  return points
}

async function fetchRedeemOperations(
  tzktBaseUrl: string,
  factoryAddress: string,
  campaignIdFilter?: number,
): Promise<ParsedRedeemOperation[]> {
  const params = new URLSearchParams({
    target: factoryAddress,
    entrypoint: 'redeem',
    status: 'applied',
  })
  if (campaignIdFilter != null) params.set('parameter.campaign_id', String(campaignIdFilter))

  const rows = await fetchAllTransactions(tzktBaseUrl, params)
  return rows
    .map((row) => parseRedeemOperation(row, campaignIdFilter))
    .filter((row): row is ParsedRedeemOperation => row !== null)
}

async function fetchCreateOperations(
  tzktBaseUrl: string,
  factoryAddress: string,
): Promise<ParsedCreateOperation[]> {
  const params = new URLSearchParams({
    target: factoryAddress,
    entrypoint: 'create_and_deposit',
    status: 'applied',
    'sort.asc': 'id',
  })

  const rows = await fetchAllTransactions(tzktBaseUrl, params)
  return rows.map((row) => ({
    id: toNumber(row.id),
    amountMutez: Math.max(0, toNumber(row.amount)),
  }))
}

export function buildCreationFeeMap(createOperations: ParsedCreateOperation[]): Map<number, number> {
  const map = new Map<number, number>()
  createOperations.forEach((op, index) => {
    map.set(index, op.amountMutez)
  })
  return map
}

async function fetchOperationGroupPayoutSummary(
  tzktBaseUrl: string,
  factoryAddress: string,
  level: number,
  counter: number,
): Promise<PayoutSummary> {
  const params = new URLSearchParams({
    sender: factoryAddress,
    level: String(level),
    counter: String(counter),
    status: 'applied',
    limit: '100',
  })

  const url = new URL('/v1/operations/transactions', tzktBaseUrl)
  url.search = params.toString()

  const rows = await fetchTzktJson<TzktTransaction[]>(url)
  const byTarget: Record<string, number> = {}
  let totalMutez = 0

  for (const row of rows) {
    const amount = Math.max(0, toNumber(row.amount))
    if (amount <= 0) continue
    const target = normalizeAddress(row.target?.address)
    if (!target) continue
    byTarget[target] = (byTarget[target] ?? 0) + amount
    totalMutez += amount
  }

  return { totalMutez, byTarget }
}

async function fetchPayoutSummariesForRedeems(
  tzktBaseUrl: string,
  factoryAddress: string,
  redeemOperations: ParsedRedeemOperation[],
): Promise<Map<string, PayoutSummary>> {
  const summaries = new Map<string, PayoutSummary>()
  const uniqueGroups = Array.from(
    new Set(redeemOperations.map((op) => operationGroupKey(op.level, op.counter))),
  )

  for (let index = 0; index < uniqueGroups.length; index += PAYOUT_FETCH_BATCH_SIZE) {
    const batch = uniqueGroups.slice(index, index + PAYOUT_FETCH_BATCH_SIZE)
    const results = await Promise.all(
      batch.map(async (groupKey) => {
        const [levelText, counterText] = groupKey.split(':')
        const level = Number(levelText)
        const counter = Number(counterText)
        const summary = await fetchOperationGroupPayoutSummary(
          tzktBaseUrl,
          factoryAddress,
          level,
          counter,
        )
        return [groupKey, summary] as const
      }),
    )
    for (const [groupKey, summary] of results) {
      summaries.set(groupKey, summary)
    }
  }

  return summaries
}

export function aggregateRedeemMetrics(
  redeemOperations: ParsedRedeemOperation[],
  payoutByGroup: Map<string, PayoutSummary>,
  creatorAddress: string,
  communityWallet: string,
): AggregateRedeemMetricsResult {
  const creatorKey = normalizeAddress(creatorAddress)
  const communityKey = normalizeAddress(communityWallet)

  let totalMutez = 0
  let creatorMutez = 0
  let communityMutez = 0
  let platformMutez = 0
  let rewardsRedeemed = 0

  for (const op of redeemOperations) {
    totalMutez += op.amountMutez
    rewardsRedeemed += op.quantity

    const groupKey = operationGroupKey(op.level, op.counter)
    const payout = payoutByGroup.get(groupKey)
    const creatorPart = payout?.byTarget[creatorKey] ?? 0
    const communityPart = payout?.byTarget[communityKey] ?? 0
    const payoutTotal = payout?.totalMutez && payout.totalMutez > 0 ? payout.totalMutez : op.amountMutez
    const platformPart = Math.max(0, payoutTotal - creatorPart - communityPart)

    creatorMutez += creatorPart
    communityMutez += communityPart
    platformMutez += platformPart
  }

  const accounted = creatorMutez + communityMutez + platformMutez
  if (accounted !== totalMutez) {
    platformMutez += totalMutez - accounted
  }

  return {
    redeemTxCount: redeemOperations.length,
    rewardsRedeemed,
    fees: {
      totalMutez,
      creatorMutez,
      communityMutez,
      platformMutez,
    },
  }
}

function buildCampaignRevenueResponse(params: {
  campaignId: number
  campaign: CampaignData
  creationFeeMutez: number
  redeemDefaultFeeMutez: number
  redeemPlatformSurchargePerThousand: number
  metrics: AggregateRedeemMetricsResult
  redeemSeries: { date: string; quantity: number }[]
  computedAt: string
  gracePeriodSeconds: number
}): CampaignRevenueResponse {
  const {
    campaignId,
    campaign,
    creationFeeMutez,
    redeemDefaultFeeMutez,
    redeemPlatformSurchargePerThousand,
    metrics,
    redeemSeries,
    computedAt,
    gracePeriodSeconds,
  } = params
  const collectorCostAtQuantityOneMutez = computeRedeemAmountMutez({
    creatorFeeMutez: campaign.redeem_fee,
    quantity: 1,
    defaultFeeMutez: redeemDefaultFeeMutez,
    platformSurchargePerThousand: redeemPlatformSurchargePerThousand,
  })
  return {
    campaignId,
    rewardBalance: campaign.reward_balance,
    totalRedeems: campaign.total_redeems,
    redeemTxCount: metrics.redeemTxCount,
    rewardsRedeemed: metrics.rewardsRedeemed,
    redeemFeeMutez: campaign.redeem_fee,
    redeemCreatorFeeMutez: campaign.redeem_fee,
    redeemDefaultFeeMutez,
    redeemPlatformSurchargePerThousand,
    collectorCostAtQuantityOneMutez,
    creatorGetsSplit: campaign.creatorGetsSplit,
    fees: metrics.fees,
    creationFeeMutez,
    redeemSeries,
    lifecycleStatus: getCampaignLifecycleStatus(campaign, new Date(), gracePeriodSeconds),
    source: 'tzkt',
    computedAt,
  }
}

export async function getCampaignRevenueById(
  tezos: TezosToolkit,
  campaignId: number,
): Promise<CampaignRevenueResponse | null> {
  const campaign = await getCampaign(tezos, campaignId)
  if (!campaign) return null

  if (!FACTORY_ADDRESS) {
    throw new Error('Factory address not configured (NEXT_PUBLIC_FACTORY_ADDRESS)')
  }

  const [wallets, redeemOperations, createOperations] = await Promise.all([
    getFactoryWallets(tezos),
    fetchRedeemOperations(
      getTzktApiBaseUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL),
      FACTORY_ADDRESS,
      campaignId,
    ),
    fetchCreateOperations(getTzktApiBaseUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL), FACTORY_ADDRESS),
  ])
  const [redeemDefaultFeeMutez, redeemPlatformSurchargePerThousand] = await Promise.all([
    getRedeemFeeDefault(tezos).catch(() => 0),
    getRedeemPlatformSurcharge(tezos).catch(() => 0),
  ])

  const payoutByGroup = await fetchPayoutSummariesForRedeems(
    getTzktApiBaseUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL),
    FACTORY_ADDRESS,
    redeemOperations,
  )
  const metrics = aggregateRedeemMetrics(
    redeemOperations,
    payoutByGroup,
    campaign.creator,
    wallets.communityWallet,
  )
  const creationFeeMap = buildCreationFeeMap(createOperations)

  const gracePeriodSeconds = await getGracePeriod(tezos).catch(() => GRACE_PERIOD_SECONDS)
  const computedAt = new Date().toISOString()
  return buildCampaignRevenueResponse({
    campaignId,
    campaign,
    creationFeeMutez: creationFeeMap.get(campaignId) ?? 0,
    redeemDefaultFeeMutez,
    redeemPlatformSurchargePerThousand,
    metrics,
    redeemSeries: buildRedeemDailySeries(redeemOperations, new Date(computedAt)),
    computedAt,
    gracePeriodSeconds,
  })
}

export async function getCampaignRevenueForAllCampaigns(
  tezos: TezosToolkit,
): Promise<CampaignRevenueResponse[]> {
  if (!FACTORY_ADDRESS) {
    throw new Error('Factory address not configured (NEXT_PUBLIC_FACTORY_ADDRESS)')
  }

  const campaignRows = await getCampaigns(tezos)
  if (campaignRows.length === 0) return []

  const tzktBaseUrl = getTzktApiBaseUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL)
  const [wallets, redeemOperations, createOperations] = await Promise.all([
    getFactoryWallets(tezos),
    fetchRedeemOperations(tzktBaseUrl, FACTORY_ADDRESS),
    fetchCreateOperations(tzktBaseUrl, FACTORY_ADDRESS),
  ])
  const [redeemDefaultFeeMutez, redeemPlatformSurchargePerThousand, gracePeriodSeconds] = await Promise.all([
    getRedeemFeeDefault(tezos).catch(() => 0),
    getRedeemPlatformSurcharge(tezos).catch(() => 0),
    getGracePeriod(tezos).catch(() => GRACE_PERIOD_SECONDS),
  ])

  const payoutByGroup = await fetchPayoutSummariesForRedeems(
    tzktBaseUrl,
    FACTORY_ADDRESS,
    redeemOperations,
  )
  const creationFeeMap = buildCreationFeeMap(createOperations)

  const redeemsByCampaign = new Map<number, ParsedRedeemOperation[]>()
  for (const redeem of redeemOperations) {
    const list = redeemsByCampaign.get(redeem.campaignId) ?? []
    list.push(redeem)
    redeemsByCampaign.set(redeem.campaignId, list)
  }

  const computedAt = new Date().toISOString()
  return campaignRows.map(({ campaignId, data }) => {
    const campaignRedeems = redeemsByCampaign.get(campaignId) ?? []
    const metrics = aggregateRedeemMetrics(
      campaignRedeems,
      payoutByGroup,
      data.creator,
      wallets.communityWallet,
    )
    return buildCampaignRevenueResponse({
      campaignId,
      campaign: data,
      creationFeeMutez: creationFeeMap.get(campaignId) ?? 0,
      redeemDefaultFeeMutez,
      redeemPlatformSurchargePerThousand,
      metrics,
      redeemSeries: buildRedeemDailySeries(campaignRedeems, new Date(computedAt)),
      computedAt,
      gracePeriodSeconds,
    })
  })
}

export function aggregateAdminRevenueTotals(
  campaigns: CampaignRevenueResponse[],
): AdminRevenueTotals {
  return campaigns.reduce<AdminRevenueTotals>(
    (totals, campaign) => {
      totals.feesTotalMutez += campaign.fees.totalMutez
      totals.feesCreatorMutez += campaign.fees.creatorMutez
      totals.feesCommunityMutez += campaign.fees.communityMutez
      totals.feesPlatformMutez += campaign.fees.platformMutez
      totals.creationFeesMutez += campaign.creationFeeMutez
      totals.redeemTxCount += campaign.redeemTxCount
      totals.rewardsRedeemed += campaign.rewardsRedeemed
      return totals
    },
    {
      feesTotalMutez: 0,
      feesCreatorMutez: 0,
      feesCommunityMutez: 0,
      feesPlatformMutez: 0,
      creationFeesMutez: 0,
      redeemTxCount: 0,
      rewardsRedeemed: 0,
    },
  )
}
