/**
 * TzKT API client for Shadownet (testnet).
 * Used when NEXT_PUBLIC_TEZOS_RPC_URL points to Shadownet; returns same shapes as Objkt
 * so the rest of the app can use one abstraction.
 * Docs: https://api.tzkt.io/
 */

import { getTzktApiBase } from './objkt-endpoint'
import type { ObjktCollection, ObjktToken, ObjktHeldToken } from './objkt'

const RPC_URL = typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_TEZOS_RPC_URL : undefined

function tzktBase(): string {
  const base = getTzktApiBase(RPC_URL)
  if (!base) throw new Error('TzKT is only used when RPC is Shadownet')
  return base
}

async function tzktGet<T>(path: string, params?: Record<string, string | number>): Promise<T> {
  const base = tzktBase()
  const search = params
    ? '?' + new URLSearchParams(Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)]))).toString()
    : ''
  const res = await fetch(`${base}${path}${search}`)
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`TzKT API responded ${res.status}: ${text}`)
  }
  return res.json()
}

// ---------------------------------------------------------------------------
// TzKT response types (minimal)
// ---------------------------------------------------------------------------

interface TzktContract {
  address: string
  alias?: string | null
  kind?: string
  tzips?: string[]
  creator?: { address: string } | null
  tokensCount?: number
}

interface TzktToken {
  id: number
  contract: { address: string; alias?: string | null }
  tokenId: string
  standard: string
  totalSupply: string
  totalBurned?: string
  totalMinted?: string
}

interface TzktTokenBalance {
  token: TzktToken
  balance: string
  account: { address: string }
}

// ---------------------------------------------------------------------------
// Mappers to Objkt shapes
// ---------------------------------------------------------------------------

function mapContractToCollection(c: TzktContract): ObjktCollection {
  const isFa2 = c.tzips?.includes('fa2') ?? c.kind === 'asset'
  return {
    contract: c.address,
    name: c.alias ?? null,
    logo: null,
    items: c.tokensCount ?? 0,
    editions: c.tokensCount ?? 0,
    collectionType: null,
    type: isFa2 ? 'fa2' : 'fa1.2',
    floorPrice: null,
    creatorAddress: c.creator?.address ?? null,
    timestamp: null,
    previewUri: null,
  }
}

/** Placeholder image for tokens without metadata (TzKT/Shadownet). */
const PLACEHOLDER_TOKEN_IMAGE = '/placeholder-token.png'

function mapTzktTokenToObjkt(t: TzktToken, contractAddress: string, burned = 0): ObjktToken {
  const supply = Number(t.totalSupply ?? 0)
  const totalBurned = Number(t.totalBurned ?? 0) || burned
  return {
    pk: t.id,
    tokenId: String(t.tokenId ?? ''),
    name: `Token #${t.tokenId ?? ''}`,
    thumbnailUri: PLACEHOLDER_TOKEN_IMAGE,
    displayUri: PLACEHOLDER_TOKEN_IMAGE,
    artifactUri: null,
    supply,
    availableEditions: Math.max(0, supply - totalBurned),
    faContract: contractAddress,
    collectionName: null,
    creatorAddresses: [],
  }
}

// ---------------------------------------------------------------------------
// Public API (same names as Objkt for drop-in use)
// ---------------------------------------------------------------------------

/**
 * Collections: contracts created by address + contracts where address holds tokens.
 * FA2/asset contracts only where possible.
 */
export async function fetchAllUserCollectionsTzkt(address: string): Promise<ObjktCollection[]> {
  const [createdRes, balancesRes] = await Promise.all([
    tzktGet<TzktContract[]>(`/v1/contracts`, { creator: address, limit: 500 }),
    tzktGet<TzktTokenBalance[]>(`/v1/tokens/balances`, { account: address, limit: 500 }),
  ])

  const byContract = new Map<string, ObjktCollection>()

  // Creator contracts: TzKT returns FA2 as "smart_contract", not "asset"; include both
  const created = Array.isArray(createdRes) ? createdRes : []
  for (const c of created) {
    const isTokenContract =
      c.kind === 'asset' ||
      (c.tzips && (c.tzips.includes('fa2') || c.tzips.includes('fa1.2'))) ||
      c.kind === 'smart_contract'
    if (isTokenContract) {
      byContract.set(c.address, mapContractToCollection(c))
    }
  }

  // Contracts where user holds tokens (add if not already)
  const balances = Array.isArray(balancesRes) ? balancesRes : []
  for (const b of balances) {
    const addr = b.token.contract.address
    if (!byContract.has(addr)) {
      byContract.set(addr, mapContractToCollection({
        address: addr,
        alias: b.token.contract.alias ?? null,
        kind: 'asset',
        tzips: [b.token.standard],
        tokensCount: 0,
      }))
    }
  }

  return Array.from(byContract.values())
}

/**
 * Tokens in a given contract (collection).
 * When userAddress is set we use balances as primary source (works on Shadownet even when
 * /v1/tokens?contract= returns empty). Otherwise we use /v1/tokens?contract=.
 */
export async function fetchCollectionTokensTzkt(
  contract: string,
  limit = 500,
  userAddress?: string | null,
): Promise<ObjktToken[]> {
  const norm = (arr: TzktToken[]) =>
    arr.map(t => mapTzktTokenToObjkt(t, contract, Number(t.totalBurned ?? 0))).filter(t => t.availableEditions > 0)

  const contractNorm = contract.trim().toLowerCase()
  // Primary: tokens from user balances for this contract (most reliable on Shadownet)
  if (userAddress) {
    try {
      const balances = await fetchHeldTokensTzkt(userAddress, limit)
      const fromContract = balances.filter(b => (b.faContract ?? '').trim().toLowerCase() === contractNorm)
      const seen = new Set<string>()
      const fromBalances = fromContract.filter(b => {
        if (seen.has(b.tokenId)) return false
        seen.add(b.tokenId)
        return true
      }) as ObjktToken[]
      if (fromBalances.length > 0) return fromBalances
    } catch {
      // fall through to /v1/tokens
    }
  }

  // Fallback: list tokens by contract from /v1/tokens
  let data: TzktToken[] = []
  try {
    const raw = await tzktGet<TzktToken[] | { tokens?: TzktToken[]; items?: TzktToken[] }>(`/v1/tokens`, { contract, limit })
    if (Array.isArray(raw)) {
      data = raw
    } else if (raw && typeof raw === 'object') {
      const o = raw as Record<string, unknown>
      if (Array.isArray(o.tokens)) data = o.tokens as TzktToken[]
      else if (Array.isArray(o.items)) data = o.items as TzktToken[]
    }
  } catch {
    data = []
  }

  return norm(data)
}

/**
 * Tokens held by an address (with quantity > 0).
 * Handles both array response and wrapped formats (e.g. Shadownet).
 */
export async function fetchHeldTokensTzkt(address: string, limit = 500): Promise<ObjktHeldToken[]> {
  const raw = await tzktGet<TzktTokenBalance[] | { items?: TzktTokenBalance[]; data?: TzktTokenBalance[] }>(
    `/v1/tokens/balances`,
    { account: address, limit },
  )
  let list: TzktTokenBalance[] = []
  if (Array.isArray(raw)) {
    list = raw
  } else if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>
    if (Array.isArray(o.items)) list = o.items as TzktTokenBalance[]
    else if (Array.isArray(o.data)) list = o.data as TzktTokenBalance[]
  }
  return list.map(b => {
    const token = mapTzktTokenToObjkt(b.token, b.token.contract.address)
    return { ...token, quantity: Number(b.balance ?? 0) }
  })
}
