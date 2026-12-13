/**
 * Factory contract interaction helpers.
 *
 * Provides typed wrappers around the BurnToRedeemFactory on-chain views
 * and entrypoints using Taquito. All amounts are BigNumber-safe.
 *
 * Factory address comes from NEXT_PUBLIC_FACTORY_ADDRESS env variable.
 */

import { TezosToolkit, OpKind } from '@taquito/taquito'
import type { BeaconWallet } from '@taquito/beacon-wallet'
import {
  MAX_REDEEM_QUANTITY,
  MAX_REDEEM_QUANTITY_HARD_CAP,
} from './redeem-math'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const FACTORY_ADDRESS = process.env.NEXT_PUBLIC_FACTORY_ADDRESS ?? ''

/** Re-exported for callers that import redeem caps from the factory module. */
export { MAX_REDEEM_QUANTITY, MAX_REDEEM_QUANTITY_HARD_CAP }

function getFactoryAddress(): string {
  if (!FACTORY_ADDRESS) {
    throw new Error('Factory address not configured (NEXT_PUBLIC_FACTORY_ADDRESS)')
  }
  return FACTORY_ADDRESS
}

// ---------------------------------------------------------------------------
// Types (mirror the on-chain campaign record)
// ---------------------------------------------------------------------------

export interface CampaignData {
  creator: string
  name: string
  slug_base: string
  slug: string
  burn_token_contract: string
  /** Derived off-chain from burn_amount_by_token_id keys (not stored on-chain). */
  burn_token_ids: number[]
  burn_amount_by_token_id: Record<number, number>
  credits_per_redeem: number
  reward_token_contract: string
  reward_token_id: number
  reward_amount: number
  reward_balance: number
  start_time: string | null
  end_time: string | null
  total_max: number
  per_address_max: number
  total_redeems: number
  /** Credits still owed across all holders. Redeem after creator close requires this to be > 0. */
  credits_outstanding: number
  ended_at: string | null
  /** Creator-defined redeem fee per unit (mutez). 0 means default fee path. */
  redeem_fee: number
  creatorGetsSplit: boolean
}

export interface CreateAndDepositParams {
  name: string
  slug_base: string
  burn_token_contract: string
  burn_tokens: [number, number][]
  credits_per_redeem: number
  reward_token_contract: string
  reward_token_id: number
  reward_amount: number
  reward_deposit: number
  start_time: string | null
  end_time: string | null
  total_max: number
  per_address_max: number
  redeem_fee: number
}

export interface BurnItem {
  tokenId: number
  amount: number
}

export interface RedeemAmountParams {
  creatorFeeMutez: number
  quantity: number
  defaultFeeMutez: number
  platformSurchargePerThousand: number
}

export interface RedeemAmountBreakdown {
  totalMutez: number
  creatorFeePerUnitMutez: number
  quantity: number
  creatorFeeTotalMutez: number
  defaultFeeMutez: number
  platformSurchargePerThousand: number
  platformSurchargeMutez: number
  usesDefaultFee: boolean
}

/** Custom-fee split (per thousand) when the creator fee is above 0. */
export interface RedeemFeeSplit {
  community: number
  creator: number
  platform: number
}

/** Where a redeem payment goes, in mutez. The three shares sum to `totalMutez`. */
export interface RedeemPayoutMutez {
  totalMutez: number
  creatorMutez: number
  communityMutez: number
  platformMutez: number
}

interface CampaignCacheEntry {
  nextCampaignId: number
  campaignsById: Map<number, CampaignData>
  updatedAt: number
}

const campaignCache = new Map<string, CampaignCacheEntry>()
const CAMPAIGN_FETCH_CHUNK_SIZE = 8

function getCampaignCacheKey(tezos: TezosToolkit): string {
  const rpcClient = tezos.rpc as { getRpcUrl?: () => string }
  const rpcUrl =
    typeof rpcClient.getRpcUrl === 'function' ? rpcClient.getRpcUrl() : 'unknown-rpc'
  return `${rpcUrl}:${getFactoryAddress().toLowerCase()}`
}

async function fetchCampaignMapByIds(
  tezos: TezosToolkit,
  campaignIds: number[],
): Promise<Map<number, CampaignData>> {
  const map = new Map<number, CampaignData>()
  for (let index = 0; index < campaignIds.length; index += CAMPAIGN_FETCH_CHUNK_SIZE) {
    const chunk = campaignIds.slice(index, index + CAMPAIGN_FETCH_CHUNK_SIZE)
    const rows = await Promise.all(
      chunk.map(async (campaignId) => ({
        campaignId,
        data: await getCampaign(tezos, campaignId),
      })),
    )
    for (const row of rows) {
      if (row.data) map.set(row.campaignId, row.data)
    }
  }
  return map
}

async function buildCampaignCache(
  tezos: TezosToolkit,
  nextCampaignId: number,
): Promise<CampaignCacheEntry> {
  const campaignIds = Array.from({ length: nextCampaignId }, (_, campaignId) => campaignId)
  const campaignsById = await fetchCampaignMapByIds(tezos, campaignIds)
  return { nextCampaignId, campaignsById, updatedAt: Date.now() }
}

async function getOrBuildCampaignCache(tezos: TezosToolkit): Promise<CampaignCacheEntry> {
  const cacheKey = getCampaignCacheKey(tezos)
  const nextCampaignId = await getNextCampaignId(tezos)
  const cached = campaignCache.get(cacheKey)

  if (!cached || nextCampaignId < cached.nextCampaignId) {
    const rebuilt = await buildCampaignCache(tezos, nextCampaignId)
    campaignCache.set(cacheKey, rebuilt)
    return rebuilt
  }

  if (nextCampaignId > cached.nextCampaignId) {
    const missingIds = Array.from(
      { length: nextCampaignId - cached.nextCampaignId },
      (_, offset) => cached.nextCampaignId + offset,
    )
    const missingCampaigns = await fetchCampaignMapByIds(tezos, missingIds)
    const mergedCampaigns = new Map(cached.campaignsById)
    missingCampaigns.forEach((data, campaignId) => mergedCampaigns.set(campaignId, data))
    const updated: CampaignCacheEntry = {
      nextCampaignId,
      campaignsById: mergedCampaigns,
      updatedAt: Date.now(),
    }
    campaignCache.set(cacheKey, updated)
    return updated
  }

  return cached
}

async function refreshCampaignInCache(
  tezos: TezosToolkit,
  campaignId: number,
  options?: { nextCampaignIdHint?: number },
): Promise<void> {
  const cacheKey = getCampaignCacheKey(tezos)
  const cached = campaignCache.get(cacheKey)
  if (!cached) return

  const refreshedCampaign = await getCampaign(tezos, campaignId).catch(() => null)
  if (!refreshedCampaign) return

  const updatedCampaigns = new Map(cached.campaignsById)
  updatedCampaigns.set(campaignId, refreshedCampaign)
  campaignCache.set(cacheKey, {
    nextCampaignId: Math.max(cached.nextCampaignId, options?.nextCampaignIdHint ?? cached.nextCampaignId),
    campaignsById: updatedCampaigns,
    updatedAt: Date.now(),
  })
}

// ---------------------------------------------------------------------------
// View helpers (read-only, no wallet needed)
// ---------------------------------------------------------------------------

/** Normalise a Taquito BigNumber field to a plain JS number */
function num(val: any): number {
  if (val == null) return 0
  if (typeof val === 'number') return val
  if (typeof val.toNumber === 'function') return val.toNumber()
  return Number(val)
}

/** Normalise a Taquito option field (Some → value, None → null) */
function optStr(val: any): string | null {
  if (val == null || val === 'None') return null
  if (typeof val === 'string') return val
  if (val instanceof Date) return val.toISOString()
  if (typeof val.Some !== 'undefined') return String(val.Some)
  return String(val)
}

/** Normalise a Taquito list to a JS array of numbers */
function numList(val: any): number[] {
  if (!val) return []
  if (Array.isArray(val)) return val.map(num)
  if (typeof val[Symbol.iterator] === 'function') return Array.from(val).map(num)
  return []
}

/** Parse map (nat, nat) or MichelsonMap to Record<number, number> */
function parseBurnAmountByTokenId(val: any): Record<number, number> {
  const result: Record<number, number> = {}
  if (!val) return result

  // Taquito returns Michelson map as MichelsonMap; Object.entries returns []
  if (typeof val.forEach === 'function') {
    val.forEach((v: any, k: any) => {
      result[num(k)] = num(v)
    })
    return result
  }

  if (typeof val === 'object' && !Array.isArray(val)) {
    for (const [k, v] of Object.entries(val)) {
      result[num(k)] = num(v)
    }
    return result
  }
  if (Array.isArray(val)) {
    for (const pair of val) {
      const [k, v] = Array.isArray(pair) ? pair : [pair?.key ?? pair?.[0], pair?.value ?? pair?.[1]]
      if (k != null && v != null) result[num(k)] = num(v)
    }
    return result
  }
  return result
}

/** Parse raw Taquito campaign view result into typed CampaignData */
function parseCampaign(raw: any): CampaignData {
  const burn_amount_by_token_id = parseBurnAmountByTokenId(raw.burn_amount_by_token_id)
  // Off-chain convenience: ids are map keys (no longer stored on-chain).
  const burn_token_ids =
    Object.keys(burn_amount_by_token_id).length > 0
      ? Object.keys(burn_amount_by_token_id)
          .map(Number)
          .sort((a, b) => a - b)
      : numList(raw.burn_token_ids)

  return {
    creator: raw.creator,
    name: typeof raw.name === 'string' ? raw.name : '',
    slug_base: typeof raw.slug_base === 'string' ? raw.slug_base : '',
    slug: typeof raw.slug === 'string' ? raw.slug : '',
    burn_token_contract: raw.burn_token_contract,
    burn_token_ids,
    burn_amount_by_token_id,
    credits_per_redeem: num(raw.credits_per_redeem) || 1,
    reward_token_contract: raw.reward_token_contract,
    reward_token_id: num(raw.reward_token_id),
    reward_amount: num(raw.reward_amount),
    reward_balance: num(raw.reward_balance),
    start_time: optStr(raw.start_time),
    end_time: optStr(raw.end_time),
    total_max: num(raw.total_max),
    per_address_max: num(raw.per_address_max),
    total_redeems: num(raw.redeem_quantity_total),
    credits_outstanding: num(raw.credits_outstanding),
    ended_at: optStr(raw.ended_at),
    redeem_fee: raw?.redeem_fee != null ? num(raw.redeem_fee) : 0,
    creatorGetsSplit: raw?.uses_custom_redeem_fee === true,
  }
}

function toTimestampMs(value: string | null): number | null {
  if (!value) return null
  const millis = new Date(value).getTime()
  if (Number.isNaN(millis)) return null
  return millis
}

function sameTimestamp(a: string | null, b: string | null): boolean {
  return toTimestampMs(a) === toTimestampMs(b)
}

function sameBurnConfig(
  campaignMap: Record<number, number>,
  burnTokens: [number, number][],
): boolean {
  if (Object.keys(campaignMap).length !== burnTokens.length) return false
  for (const [tokenId, amount] of burnTokens) {
    if ((campaignMap[tokenId] ?? -1) !== amount) return false
  }
  return true
}

function matchesCreateParams(
  campaign: CampaignData,
  userAddress: string,
  params: CreateAndDepositParams,
): boolean {
  const sameCreator = campaign.creator.toLowerCase() === userAddress.toLowerCase()
  const sameBurnContract =
    campaign.burn_token_contract.toLowerCase() === params.burn_token_contract.toLowerCase()
  const sameRewardContract =
    campaign.reward_token_contract.toLowerCase() === params.reward_token_contract.toLowerCase()

  return (
    sameCreator &&
    sameBurnContract &&
    sameRewardContract &&
    campaign.name === params.name &&
    campaign.slug_base === params.slug_base &&
    campaign.reward_token_id === params.reward_token_id &&
    campaign.reward_amount === params.reward_amount &&
    campaign.reward_balance === params.reward_deposit &&
    campaign.credits_per_redeem === params.credits_per_redeem &&
    campaign.total_max === params.total_max &&
    campaign.per_address_max === params.per_address_max &&
    campaign.redeem_fee === params.redeem_fee &&
    sameTimestamp(campaign.start_time, params.start_time) &&
    sameTimestamp(campaign.end_time, params.end_time) &&
    sameBurnConfig(campaign.burn_amount_by_token_id, params.burn_tokens)
  )
}

/** Compute required mutez for redeem under Factory surcharge model. */
export function computeRedeemAmountBreakdown({
  creatorFeeMutez,
  quantity,
  defaultFeeMutez,
  platformSurchargePerThousand,
}: RedeemAmountParams): RedeemAmountBreakdown {
  const safeQuantity = Math.max(1, Math.floor(quantity))
  const creatorFeePerUnit = Math.max(0, Math.floor(creatorFeeMutez))
  const defaultFee = Math.max(0, Math.floor(defaultFeeMutez))
  const surchargePerThousand = Math.max(0, Math.floor(platformSurchargePerThousand))

  if (creatorFeePerUnit === 0) {
    return {
      totalMutez: defaultFee,
      creatorFeePerUnitMutez: 0,
      quantity: safeQuantity,
      creatorFeeTotalMutez: 0,
      defaultFeeMutez: defaultFee,
      platformSurchargePerThousand: surchargePerThousand,
      platformSurchargeMutez: 0,
      usesDefaultFee: true,
    }
  }

  const creatorFeeTotal = creatorFeePerUnit * safeQuantity
  const uncappedPlatformSurchargeMutez = Math.floor(
    (creatorFeePerUnit * surchargePerThousand) / 1000,
  )
  const platformSurchargeMutez = Math.min(uncappedPlatformSurchargeMutez, defaultFee)
  return {
    totalMutez: creatorFeeTotal + platformSurchargeMutez,
    creatorFeePerUnitMutez: creatorFeePerUnit,
    quantity: safeQuantity,
    creatorFeeTotalMutez: creatorFeeTotal,
    defaultFeeMutez: defaultFee,
    platformSurchargePerThousand: surchargePerThousand,
    platformSurchargeMutez,
    usesDefaultFee: false,
  }
}

/** Compute required mutez for redeem under Factory surcharge model. */
export function computeRedeemAmountMutez(params: RedeemAmountParams): number {
  return computeRedeemAmountBreakdown(params).totalMutez
}

function splitMutezPerThousand(amountMutez: number, perThousand: number): number {
  const amount = Math.max(0, Math.floor(amountMutez))
  const share = Math.max(0, Math.floor(perThousand))
  return Math.floor((amount * share) / 1000)
}

/**
 * Split a redeem payment the same way the Factory does.
 * Creator fee 0: default fee once, community share then the rest to platform.
 * Creator fee above 0: that fee times quantity is split creator/community/platform,
 * and the one-time platform surcharge is added to the platform share.
 */
export function computeRedeemPayoutMutez(
  params: RedeemAmountParams & {
    customSplit: RedeemFeeSplit
    minFeeCommunityPerThousand: number
  },
): RedeemPayoutMutez {
  const breakdown = computeRedeemAmountBreakdown(params)
  if (breakdown.usesDefaultFee) {
    const communityMutez = splitMutezPerThousand(
      breakdown.totalMutez,
      params.minFeeCommunityPerThousand,
    )
    return {
      totalMutez: breakdown.totalMutez,
      creatorMutez: 0,
      communityMutez,
      platformMutez: breakdown.totalMutez - communityMutez,
    }
  }

  const fee = breakdown.creatorFeeTotalMutez
  const creatorMutez = splitMutezPerThousand(fee, params.customSplit.creator)
  const communityMutez = splitMutezPerThousand(fee, params.customSplit.community)
  const platformShareMutez = splitMutezPerThousand(fee, params.customSplit.platform)
  const remainderMutez = fee - (communityMutez + creatorMutez + platformShareMutez)
  return {
    totalMutez: breakdown.totalMutez,
    creatorMutez,
    communityMutez,
    platformMutez: platformShareMutez + remainderMutez + breakdown.platformSurchargeMutez,
  }
}

/**
 * Redeem confirm payout. Returns null until the split that applies to this
 * campaign has been read from the Factory.
 */
export function computeRedeemConfirmPayout(input: {
  creatorFeeMutez: number
  quantity: number
  defaultFeeMutez: number
  platformSurchargePerThousand: number
  customSplit?: RedeemFeeSplit | null
  minFeeCommunityPerThousand?: number | null
}): RedeemPayoutMutez | null {
  const creatorFeeMutez = Math.max(0, Math.floor(input.creatorFeeMutez))
  if (creatorFeeMutez > 0) {
    if (!input.customSplit) return null
  } else if (input.minFeeCommunityPerThousand == null) {
    return null
  }

  return computeRedeemPayoutMutez({
    creatorFeeMutez,
    quantity: input.quantity,
    defaultFeeMutez: input.defaultFeeMutez,
    platformSurchargePerThousand: input.platformSurchargePerThousand,
    customSplit: input.customSplit ?? { community: 0, creator: 0, platform: 0 },
    minFeeCommunityPerThousand: input.minFeeCommunityPerThousand ?? 0,
  })
}

/**
 * Read a campaign from the factory via on-chain view.
 * Returns null if the campaign does not exist.
 */
export async function getCampaign(
  tezos: TezosToolkit,
  campaignId: number,
): Promise<CampaignData | null> {
  const factoryAddress = getFactoryAddress()
  try {
    const contract = await tezos.contract.at(factoryAddress)
    const raw = await contract.contractViews
      .get_campaign(campaignId)
      .executeView({ viewCaller: factoryAddress })
    return parseCampaign(raw)
  } catch (err: any) {
    if (
      typeof err?.message === 'string' &&
      err.message.includes('CAMPAIGN_NOT_FOUND')
    ) {
      return null
    }
    throw err
  }
}

/**
 * Resolve on-chain slug → campaign. Returns null if missing.
 * Prefer pairing with parseCampaignIdFromSlug for the numeric id.
 */
export async function getCampaignBySlug(
  tezos: TezosToolkit,
  slug: string,
): Promise<CampaignData | null> {
  const factoryAddress = getFactoryAddress()
  try {
    const contract = await tezos.contract.at(factoryAddress)
    const raw = await contract.contractViews
      .get_campaign_by_slug(slug)
      .executeView({ viewCaller: factoryAddress })
    return parseCampaign(raw)
  } catch (err: any) {
    const message = typeof err?.message === 'string' ? err.message : ''
    if (message.includes('SLUG_NOT_FOUND') || message.includes('CAMPAIGN_NOT_FOUND')) {
      return null
    }
    throw err
  }
}

/** Resolve slug → campaign_id via on-chain view. */
export async function getCampaignIdBySlug(
  tezos: TezosToolkit,
  slug: string,
): Promise<number | null> {
  const factoryAddress = getFactoryAddress()
  try {
    const contract = await tezos.contract.at(factoryAddress)
    const raw = await contract.contractViews
      .get_campaign_id_by_slug(slug)
      .executeView({ viewCaller: factoryAddress })
    return num(raw)
  } catch (err: any) {
    const message = typeof err?.message === 'string' ? err.message : ''
    if (message.includes('SLUG_NOT_FOUND')) return null
    throw err
  }
}

/** Read the current platform fee (in mutez). */
export async function getPlatformFee(tezos: TezosToolkit): Promise<number> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.contract.at(factoryAddress)
  const raw = await contract.contractViews
    .get_platform_fee()
    .executeView({ viewCaller: factoryAddress })
  return num(raw)
}

/** Hard ceiling for admin-configurable burn list caps (matches Factory.MAX_BURN_ITEMS_HARD_CAP). */
export const MAX_BURN_ITEMS_HARD_CAP = 20

/** Default create / burn_batch / redeem caps when the view is unavailable (pre-upgrade factory). */
export const DEFAULT_MAX_CREATE_BURN_ITEMS = MAX_BURN_ITEMS_HARD_CAP
export const DEFAULT_MAX_BURN_BATCH_ITEMS = MAX_BURN_ITEMS_HARD_CAP
export const DEFAULT_MAX_REDEEM_QUANTITY = MAX_REDEEM_QUANTITY_HARD_CAP

/** Matches Factory.DEFAULT_GRACE_PERIOD / GRACE_PERIOD_MIN / GRACE_PERIOD_MAX (seconds). */
export const DEFAULT_GRACE_PERIOD_SECONDS = 259_200
export const GRACE_PERIOD_MIN_SECONDS = 86_400
export const GRACE_PERIOD_MAX_SECONDS = 1_209_600

/** Admin UI uses whole days; contract storage/entrypoints use seconds. */
export const SECONDS_PER_DAY = 86_400
export const GRACE_PERIOD_MIN_DAYS = GRACE_PERIOD_MIN_SECONDS / SECONDS_PER_DAY
export const GRACE_PERIOD_MAX_DAYS = GRACE_PERIOD_MAX_SECONDS / SECONDS_PER_DAY
export const DEFAULT_GRACE_PERIOD_DAYS = DEFAULT_GRACE_PERIOD_SECONDS / SECONDS_PER_DAY

export function gracePeriodDaysToSeconds(days: number): number {
  return days * SECONDS_PER_DAY
}

export function gracePeriodSecondsToDays(seconds: number): number {
  return seconds / SECONDS_PER_DAY
}

/** Read max burn_items length on create_and_deposit. */
export async function getMaxCreateBurnItems(tezos: TezosToolkit): Promise<number> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.contract.at(factoryAddress)
  const raw = await contract.contractViews
    .get_max_create_burn_items()
    .executeView({ viewCaller: factoryAddress })
  return num(raw)
}

/** Read max burn_items length on burn_batch. */
export async function getMaxBurnBatchItems(tezos: TezosToolkit): Promise<number> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.contract.at(factoryAddress)
  const raw = await contract.contractViews
    .get_max_burn_batch_items()
    .executeView({ viewCaller: factoryAddress })
  return num(raw)
}

/** Read max redeem quantity per redeem call. */
export async function getMaxRedeemQuantity(tezos: TezosToolkit): Promise<number> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.contract.at(factoryAddress)
  const raw = await contract.contractViews
    .get_max_redeem_quantity()
    .executeView({ viewCaller: factoryAddress })
  return num(raw)
}

/** Read global grace period in seconds. */
export async function getGracePeriod(tezos: TezosToolkit): Promise<number> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.contract.at(factoryAddress)
  const raw = await contract.contractViews
    .get_grace_period()
    .executeView({ viewCaller: factoryAddress })
  return num(raw)
}

/** Read the next campaign id that will be assigned. */
export async function getNextCampaignId(tezos: TezosToolkit): Promise<number> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.contract.at(factoryAddress)
  const raw = await contract.contractViews
    .get_next_campaign_id()
    .executeView({ viewCaller: factoryAddress })
  return num(raw)
}

/** Read redeem fee split (community, creator, platform per thousand) when creator defines fee. */
export async function getRedeemFeeSplit(tezos: TezosToolkit): Promise<RedeemFeeSplit> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.contract.at(factoryAddress)
  const raw = await contract.contractViews
    .get_redeem_fee_split()
    .executeView({ viewCaller: factoryAddress })
  return {
    community: num(raw.community),
    creator: num(raw.creator),
    platform: num(raw.platform),
  }
}

/** Read minimum redeem fee (mutez) when creator chooses 0. */
export async function getRedeemFeeDefault(tezos: TezosToolkit): Promise<number> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.contract.at(factoryAddress)
  const raw = await contract.contractViews
    .get_redeem_fee_default()
    .executeView({ viewCaller: factoryAddress })
  return num(raw)
}

/** Read community per thousand of the minimum fee when creator chose 0 (rest = platform). */
export async function getRedeemMinFeeSplit(
  tezos: TezosToolkit,
): Promise<number> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.contract.at(factoryAddress)
  const raw = await contract.contractViews
    .get_redeem_min_fee_split()
    .executeView({ viewCaller: factoryAddress })
  return num(raw)
}

/** Read platform surcharge per thousand of creator fee when creator fee > 0. */
export async function getRedeemPlatformSurcharge(
  tezos: TezosToolkit,
): Promise<number> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.contract.at(factoryAddress)
  const raw = await contract.contractViews
    .get_redeem_platform_surcharge()
    .executeView({ viewCaller: factoryAddress })
  return num(raw)
}

/** Read the redeem credits for an address in a campaign. */
export async function getRedeemCredits(
  tezos: TezosToolkit,
  campaignId: number,
  address: string,
): Promise<number> {
  const factoryAddress = getFactoryAddress()
  try {
    const contract = await tezos.contract.at(factoryAddress)
    const raw = await contract.contractViews
      .get_redeem_credits({ campaign_id: campaignId, address })
      .executeView({ viewCaller: factoryAddress })
    return num(raw)
  } catch {
    return 0
  }
}

/** Read how many times an address has already redeemed in a campaign. */
export async function getRedeemsForUser(
  tezos: TezosToolkit,
  campaignId: number,
  address: string,
): Promise<number> {
  const factoryAddress = getFactoryAddress()
  try {
    const contract = await tezos.contract.at(factoryAddress)
    const storage = (await contract.storage()) as any
    const redeemsMap = storage?.redeem_quantity_by_user
    if (!redeemsMap || typeof redeemsMap.get !== 'function') return 0

    const raw = await redeemsMap
      .get({ campaign_id: campaignId, address })
      .catch(() => undefined)

    return num(raw ?? 0)
  } catch {
    return 0
  }
}

/**
 * Fetch all campaigns from the factory (all IDs from 0 to next_campaign_id - 1).
 * Newest first. Used by admin panel for stats, active list, and history.
 */
export async function getCampaigns(
  tezos: TezosToolkit,
): Promise<{ campaignId: number; data: CampaignData }[]> {
  const cache = await getOrBuildCampaignCache(tezos)
  return Array.from(cache.campaignsById.entries())
    .sort(([leftId], [rightId]) => rightId - leftId)
    .map(([campaignId, data]) => ({ campaignId, data }))
}

/**
 * Fetch all campaigns created by a given address.
 * Iterates campaign IDs from 0 to next_campaign_id - 1 and filters by creator.
 */
export async function getCampaignsByCreator(
  tezos: TezosToolkit,
  creatorAddress: string,
): Promise<{ campaignId: number; data: CampaignData }[]> {
  const cache = await getOrBuildCampaignCache(tezos)
  const normalizedCreator = creatorAddress.toLowerCase()
  const creatorCampaignIds = Array.from(cache.campaignsById.entries())
    .filter(([, data]) => data.creator.toLowerCase() === normalizedCreator)
    .map(([campaignId]) => campaignId)

  if (creatorCampaignIds.length > 0) {
    const refreshedCreatorCampaigns = await fetchCampaignMapByIds(tezos, creatorCampaignIds)
    const updatedCampaigns = new Map(cache.campaignsById)
    refreshedCreatorCampaigns.forEach((data, campaignId) => updatedCampaigns.set(campaignId, data))
    campaignCache.set(getCampaignCacheKey(tezos), {
      nextCampaignId: cache.nextCampaignId,
      campaignsById: updatedCampaigns,
      updatedAt: Date.now(),
    })
  }

  const latestCache = campaignCache.get(getCampaignCacheKey(tezos)) ?? cache
  return creatorCampaignIds
    .sort((leftId, rightId) => rightId - leftId)
    .map((campaignId) => {
      const data = latestCache.campaignsById.get(campaignId)
      if (!data) return null
      return { campaignId, data }
    })
    .filter((row): row is { campaignId: number; data: CampaignData } => row !== null)
}

// ---------------------------------------------------------------------------
// Entrypoint helpers (require wallet / signer)
// ---------------------------------------------------------------------------

/**
 * Create a campaign and deposit reward tokens.
 *
 * Two sequential wallet operations so the Temple wallet shows the platform fee
 * in the second signature:
 * 1. FA2 operator approval (0 tez)
 * 2. create_and_deposit (platform fee)
 *
 * Returns the operation hash and resolves the created campaign id after confirmation.
 */
export async function createAndDeposit(
  tezos: TezosToolkit,
  userAddress: string,
  params: CreateAndDepositParams,
  platformFeeMutez: number,
): Promise<{ opHash: string; campaignId: number; slug: string }> {
  const factoryAddress = getFactoryAddress()
  const nextIdBefore = await getNextCampaignId(tezos)

  const factoryContract = await tezos.wallet.at(factoryAddress)
  const fa2Contract = await tezos.wallet.at(params.reward_token_contract)

  // 1. Approval (0 tez) — Temple shows "0 tez"
  const approvalOp = fa2Contract.methodsObject.update_operators([
    {
      add_operator: {
        owner: userAddress,
        operator: factoryAddress,
        token_id: params.reward_token_id,
      },
    },
  ])

  // 2. Create with platform fee — Temple shows the amount
  const createOp = factoryContract.methodsObject.create_and_deposit({
    name: params.name,
    slug_base: params.slug_base,
    burn_token_contract: params.burn_token_contract,
    burn_items: params.burn_tokens,
    credits_per_redeem: params.credits_per_redeem,
    reward_token_contract: params.reward_token_contract,
    reward_token_id: params.reward_token_id,
    reward_amount: params.reward_amount,
    reward_deposit: params.reward_deposit,
    start_time: params.start_time ?? null,
    end_time: params.end_time ?? null,
    total_max: params.total_max,
    per_address_max: params.per_address_max,
    redeem_fee: params.redeem_fee,
  })

  // Batching both operations so the user only signs ONCE, and the fee is shown
  const batch = tezos.wallet.batch()
    .withContractCall(approvalOp)
    .with([
      {
        kind: OpKind.TRANSACTION,
        ...createOp.toTransferParams({
          amount: platformFeeMutez,
          mutez: true
        })
      }
    ])

  const batchOp = await batch.send()
  await batchOp.confirmation(1)

  const nextIdAfter = await getNextCampaignId(tezos)
  const searchFrom = Math.max(nextIdBefore, nextIdAfter - 50)
  let resolvedCampaignId = nextIdAfter > 0 ? nextIdAfter - 1 : nextIdBefore
  let resolvedSlug = `${params.slug_base}-id${resolvedCampaignId}`

  for (let id = nextIdAfter - 1; id >= searchFrom; id -= 1) {
    const campaign = await getCampaign(tezos, id)
    if (!campaign) continue
    if (matchesCreateParams(campaign, userAddress, params)) {
      resolvedCampaignId = id
      resolvedSlug = campaign.slug || `${params.slug_base}-id${id}`
      break
    }
  }

  await refreshCampaignInCache(tezos, resolvedCampaignId, { nextCampaignIdHint: nextIdAfter })
  return { opHash: batchOp.opHash, campaignId: resolvedCampaignId, slug: resolvedSlug }
}

/**
 * Burn multiple tokens in one transaction via burn_batch.
 *
 * Batches FA2 operator approval (once per unique token_id) + factory.burn_batch.
 * Credits = sum(amount_i / burn_amount_i) per campaign config.
 */
export async function burnBatchForCampaign(
  tezos: TezosToolkit,
  userAddress: string,
  campaignId: number,
  burns: BurnItem[],
  burnTokenContract: string,
): Promise<string> {
  const factoryAddress = getFactoryAddress()
  if (burns.length === 0) {
    throw new Error('At least one burn item must be specified')
  }

  const factoryContract = await tezos.wallet.at(factoryAddress)
  const fa2Contract = await tezos.wallet.at(burnTokenContract)

  let batch = tezos.wallet.batch()

  const uniqueIds = Array.from(new Set(burns.map((b) => b.tokenId)))
  for (const tokenId of uniqueIds) {
    const approvalOp = fa2Contract.methodsObject.update_operators([
      {
        add_operator: {
          owner: userAddress,
          operator: factoryAddress,
          token_id: tokenId,
        },
      },
    ])
    batch = batch.withContractCall(approvalOp)
  }

  const burnOp = factoryContract.methodsObject.burn_batch({
    campaign_id: campaignId,
    burn_items: burns.map((b) => [b.tokenId, b.amount]),
  })
  batch = batch.with([
    {
      kind: OpKind.TRANSACTION,
      ...burnOp.toTransferParams({ amount: 0, mutez: true }),
    }
  ])

  const op = await batch.send()
  await op.confirmation(1)
  await refreshCampaignInCache(tezos, campaignId)

  return op.opHash
}

/**
 * Redeem reward for a campaign. No approval needed (factory holds the tokens).
 * amountMutez must match contract formula exactly:
 * - creator fee = 0  -> default fee
 * - creator fee > 0  -> quantity * creator fee + platform surcharge (capped by default fee)
 */
export async function redeemForCampaign(
  tezos: TezosToolkit,
  campaignId: number,
  amountMutez: number = 0,
  quantity: number = 1,
): Promise<string> {
  const factoryAddress = getFactoryAddress()
  const factoryContract = await tezos.wallet.at(factoryAddress)
  const qty = Math.max(1, Math.min(Math.floor(quantity), MAX_REDEEM_QUANTITY_HARD_CAP))
  const redeemCall = factoryContract.methodsObject.redeem({ campaign_id: campaignId, quantity: qty })
  const op = await redeemCall.send({ amount: amountMutez, mutez: true })
  await op.confirmation(1)
  await refreshCampaignInCache(tezos, campaignId)
  return op.opHash
}

/**
 * Withdraw remaining reward balance and close a campaign (creator only).
 * mode: 0 = to_creator, 1 = to_community, 2 = burn_remaining
 */
export async function withdrawForCampaign(
  tezos: TezosToolkit,
  campaignId: number,
  mode: 0 | 1 | 2,
): Promise<string> {
  const factoryAddress = getFactoryAddress()
  const factoryContract = await tezos.wallet.at(factoryAddress)
  const op = await factoryContract.methodsObject
    .withdraw({ campaign_id: campaignId, mode })
    .send()
  await op.confirmation(1)
  await refreshCampaignInCache(tezos, campaignId)
  return op.opHash
}

// ---------------------------------------------------------------------------
// Admin reads (platform_wallet only)
// ---------------------------------------------------------------------------

export interface FactoryWallets {
  platformWallet: string
  communityWallet: string
  pendingAdmin: string | null
}

function parseOptionalAddress(val: unknown): string | null {
  if (val == null) return null
  if (typeof val === 'string') return val
  if (typeof val === 'object' && val !== null) {
    const record = val as Record<string, unknown>
    if ('Some' in record && record.Some != null) return String(record.Some)
    if ('None' in record) return null
  }
  return String(val)
}

/**
 * Read platform/community wallets and pending admin from Factory storage.
 * Phase B: replace with on-chain views (get_platform_wallet, etc.) after redeploy.
 */
export async function getFactoryWallets(tezos: TezosToolkit): Promise<FactoryWallets> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.contract.at(factoryAddress)
  const storage = (await contract.storage()) as Record<string, unknown>
  return {
    platformWallet: String(storage.platform_wallet),
    communityWallet: String(storage.community_wallet),
    pendingAdmin: parseOptionalAddress(storage.pending_platform_wallet),
  }
}

/** Get Factory contract balance in mutez (for admin panel). */
export async function getContractBalance(
  tezos: TezosToolkit,
): Promise<number> {
  const factoryAddress = getFactoryAddress()
  const balance = await tezos.rpc.getBalance(factoryAddress)
  if (balance == null) return 0
  if (typeof balance === 'number') return balance
  if (typeof (balance as any).toNumber === 'function') return (balance as any).toNumber()
  return Number(balance)
}

/** Admin: set platform fee (mutez). Caller must be platform_wallet. */
export async function setPlatformFee(
  tezos: TezosToolkit,
  newFeeMutez: number,
): Promise<string> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.wallet.at(factoryAddress)
  const op = await contract.methodsObject.set_platform_fee(newFeeMutez).send()
  await op.confirmation(1)
  return op.opHash
}

/** Admin: set max burn_items on create_and_deposit (1..MAX_BURN_ITEMS_HARD_CAP). */
export async function setMaxCreateBurnItems(
  tezos: TezosToolkit,
  newMax: number,
): Promise<string> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.wallet.at(factoryAddress)
  const op = await contract.methodsObject.set_max_create_burn_items(newMax).send()
  await op.confirmation(1)
  return op.opHash
}

/** Admin: set max burn_items on burn_batch (1..MAX_BURN_ITEMS_HARD_CAP). */
export async function setMaxBurnBatchItems(
  tezos: TezosToolkit,
  newMax: number,
): Promise<string> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.wallet.at(factoryAddress)
  const op = await contract.methodsObject.set_max_burn_batch_items(newMax).send()
  await op.confirmation(1)
  return op.opHash
}

/** Admin: set max redeem quantity per call (1..MAX_REDEEM_QUANTITY_HARD_CAP). */
export async function setMaxRedeemQuantity(
  tezos: TezosToolkit,
  newMax: number,
): Promise<string> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.wallet.at(factoryAddress)
  const op = await contract.methodsObject.set_max_redeem_quantity(newMax).send()
  await op.confirmation(1)
  return op.opHash
}

/** Admin: set global grace period in seconds (GRACE_PERIOD_MIN..MAX). */
export async function setGracePeriod(
  tezos: TezosToolkit,
  newPeriodSeconds: number,
): Promise<string> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.wallet.at(factoryAddress)
  const op = await contract.methodsObject.set_grace_period(newPeriodSeconds).send()
  await op.confirmation(1)
  return op.opHash
}

/** platform_wallet: propose a new platform wallet. New address must call acceptPlatformWallet(). */
export async function proposePlatformWallet(
  tezos: TezosToolkit,
  newWallet: string,
): Promise<string> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.wallet.at(factoryAddress)
  const op = await contract.methodsObject.propose_platform_wallet(newWallet).send()
  await op.confirmation(1)
  return op.opHash
}

/** Pending platform_wallet: accept the proposed platform wallet transfer. */
export async function acceptPlatformWallet(tezos: TezosToolkit): Promise<string> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.wallet.at(factoryAddress)
  const op = await contract.methodsObject.accept_platform_wallet().send()
  await op.confirmation(1)
  return op.opHash
}

/** Admin: set community wallet. Caller must be platform_wallet. */
export async function setCommunityWallet(
  tezos: TezosToolkit,
  newWallet: string,
): Promise<string> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.wallet.at(factoryAddress)
  const op = await contract.methodsObject.set_community_wallet(newWallet).send()
  await op.confirmation(1)
  return op.opHash
}

/** Admin: set redeem fee split (community, creator, platform per thousand; sum must be 1000). */
export async function setRedeemFeeSplit(
  tezos: TezosToolkit,
  communityPerThousand: number,
  creatorPerThousand: number,
  platformPerThousand: number,
): Promise<string> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.wallet.at(factoryAddress)
  const op = await contract.methodsObject
    .set_redeem_fee_split({
      community_per_thousand: communityPerThousand,
      creator_per_thousand: creatorPerThousand,
      platform_per_thousand: platformPerThousand,
    })
    .send()
  await op.confirmation(1)
  return op.opHash
}

/** Admin: set minimum redeem fee (mutez) when creator chooses 0. */
export async function setRedeemFeeDefault(
  tezos: TezosToolkit,
  newMinMutez: number,
): Promise<string> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.wallet.at(factoryAddress)
  const op = await contract.methodsObject
    .set_redeem_fee_default(newMinMutez)
    .send()
  await op.confirmation(1)
  return op.opHash
}

/** platform_wallet: set community per thousand of the minimum fee (rest = platform). */
export async function setRedeemMinFeeSplit(
  tezos: TezosToolkit,
  communityPerThousand: number,
): Promise<string> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.wallet.at(factoryAddress)
  const op = await contract.methodsObject
    .set_redeem_min_fee_split(communityPerThousand)
    .send()
  await op.confirmation(1)
  return op.opHash
}

/** platform_wallet: set platform surcharge per thousand of creator fee. */
export async function setRedeemPlatformSurcharge(
  tezos: TezosToolkit,
  surchargePerThousand: number,
): Promise<string> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.wallet.at(factoryAddress)
  const op = await contract.methodsObject
    .set_redeem_platform_surcharge(surchargePerThousand)
    .send()
  await op.confirmation(1)
  return op.opHash
}

/** Admin: withdraw all tez from the Factory to platform_wallet. */
export async function recoverTez(tezos: TezosToolkit): Promise<string> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.wallet.at(factoryAddress)
  const op = await contract.methodsObject.recover_tez().send()
  await op.confirmation(1)
  return op.opHash
}

export interface WithdrawStuckTokensParams {
  contract_address: string
  token_id: number
  amount: number
  destination: string
}

/** Admin: withdraw FA2 tokens stuck in the Factory (e.g. sent by mistake). Use with care. */
export async function recoverTokens(
  tezos: TezosToolkit,
  params: WithdrawStuckTokensParams
): Promise<string> {
  const factoryAddress = getFactoryAddress()
  const contract = await tezos.wallet.at(factoryAddress)
  const op = await contract.methodsObject
    .recover_tokens(params)
    .send()
  await op.confirmation(1)
  return op.opHash
}
