/**
 * Read FA2 token balances directly from contract storage via RPC.
 * Used when the indexer (Objkt) returns no tokens (e.g. Shadownet gaps).
 *
 * Supports FA2 layouts:
 * - Test FA2: storage.next_token_id + view get_balance
 * - Objkt FA2: storage.last_token_id + view balance_of
 * - Metadata-only FA2: storage.token_metadata (+ optional total_supply)
 */

import { MichelCodecPacker, type TezosToolkit } from '@taquito/taquito'
import type { ObjktToken } from './objkt'
import { getPlaceholderForTokenId } from './objkt'

const MAX_TOKEN_IDS_WHEN_UNKNOWN = 200

type ContractWithViews = {
  views?: Record<string, (args: unknown) => ViewExecution>
}

type ViewExecution = {
  read?: () => Promise<unknown>
  get?: () => Promise<unknown>
}

function ensureMichelCodecPacker(tezos: TezosToolkit): void {
  tezos.setPackerProvider(new MichelCodecPacker())
}

function toObjktToken(contract: string, tokenId: number, balance: number): ObjktToken {
  const placeholder = getPlaceholderForTokenId(tokenId)
  return {
    pk: tokenId,
    tokenId: String(tokenId),
    name: `Token #${tokenId}`,
    thumbnailUri: placeholder,
    displayUri: placeholder,
    artifactUri: null,
    supply: balance,
    availableEditions: balance,
    faContract: contract,
    collectionName: null,
    creatorAddresses: [],
  }
}

function toNumber(val: unknown): number {
  if (val == null) return 0
  if (typeof val === 'number' && !Number.isNaN(val)) return val
  if (typeof val === 'object' && val !== null && 'toNumber' in val) {
    return (val as { toNumber: () => number }).toNumber()
  }
  return Number(val)
}

function readNextTokenIdField(storage: Record<string, unknown>): number | null {
  const raw = storage.next_token_id ?? storage.nextTokenId
  if (raw === undefined || raw === null) return null
  return toNumber(raw)
}

function readLastTokenIdField(storage: Record<string, unknown>): number | null {
  const raw = storage.last_token_id ?? storage.lastTokenId
  if (raw === undefined || raw === null) return null
  return toNumber(raw)
}

async function readTokenMetadataExists(
  storage: Record<string, unknown>,
  tokenId: number,
): Promise<boolean> {
  const tokenMetadata = storage.token_metadata as { get?: (key: number) => Promise<unknown> } | undefined
  if (!tokenMetadata?.get) return false
  const entry = await tokenMetadata.get(tokenId)
  return entry != null
}

/**
 * True when the FA2 contract has never minted a token (or metadata map is empty).
 */
export async function isFa2CollectionEmptyFromStorage(
  storage: Record<string, unknown>,
): Promise<boolean> {
  const next = readNextTokenIdField(storage)
  if (next !== null) return next === 0

  const last = readLastTokenIdField(storage)
  if (last !== null) {
    if (last > 0) return false
    return !(await readTokenMetadataExists(storage, 0))
  }

  if (storage.total_supply !== undefined && storage.total_supply !== null) {
    if (toNumber(storage.total_supply) === 0) return true
  }

  if (storage.token_metadata) {
    return !(await readTokenMetadataExists(storage, 0))
  }

  return false
}

/**
 * On-chain check for an empty FA2 collection (Objkt-style or test FA2).
 */
export async function isFa2CollectionEmpty(
  tezos: TezosToolkit,
  contractAddress: string,
): Promise<boolean> {
  ensureMichelCodecPacker(tezos)
  const contract = await tezos.contract.at(contractAddress)
  const storage = (await contract.storage()) as Record<string, unknown>
  return isFa2CollectionEmptyFromStorage(storage)
}

/**
 * Max token ids to scan when resolving wallet balances.
 * Sync helper for tests; prefers async resolver when metadata must be checked.
 */
export function resolveFa2MaxTokenId(storage: Record<string, unknown>): number {
  const next = readNextTokenIdField(storage)
  if (next !== null) return Math.min(next, MAX_TOKEN_IDS_WHEN_UNKNOWN)

  const last = readLastTokenIdField(storage)
  if (last !== null) return Math.min(last + 1, MAX_TOKEN_IDS_WHEN_UNKNOWN)

  if (storage.total_supply !== undefined && toNumber(storage.total_supply) === 0) return 0

  return MAX_TOKEN_IDS_WHEN_UNKNOWN
}

async function resolveFa2MaxTokenIdAsync(storage: Record<string, unknown>): Promise<number> {
  const next = readNextTokenIdField(storage)
  if (next !== null) return Math.min(next, MAX_TOKEN_IDS_WHEN_UNKNOWN)

  const last = readLastTokenIdField(storage)
  if (last !== null) {
    if (last === 0) {
      return (await readTokenMetadataExists(storage, 0)) ? 1 : 0
    }
    return Math.min(last + 1, MAX_TOKEN_IDS_WHEN_UNKNOWN)
  }

  if (storage.total_supply !== undefined && toNumber(storage.total_supply) === 0) return 0

  if (storage.token_metadata) {
    const tokenMetadata = storage.token_metadata as { get?: (key: number) => Promise<unknown> }
    if (tokenMetadata.get) {
      let upper = 0
      while (upper < MAX_TOKEN_IDS_WHEN_UNKNOWN) {
        const entry = await tokenMetadata.get(upper)
        if (entry == null) break
        upper++
      }
      return upper
    }
  }

  return MAX_TOKEN_IDS_WHEN_UNKNOWN
}

async function readFa2Balance(
  contract: ContractWithViews,
  storage: Record<string, unknown>,
  ownerAddress: string,
  tokenId: number,
): Promise<number> {
  const getBalanceView = contract.views?.get_balance ?? contract.views?.getBalance
  if (getBalanceView) {
    const viewResult = getBalanceView({ owner: ownerAddress, token_id: tokenId })
    const balanceVal = await (typeof viewResult.read === 'function'
      ? viewResult.read()
      : (viewResult.get as () => Promise<unknown>)())
    return toNumber(balanceVal)
  }

  const balanceOfView = contract.views?.balance_of
  if (balanceOfView) {
    const viewResult = balanceOfView([{ owner: ownerAddress, token_id: tokenId }])
    const rows = (await viewResult.read()) as Array<{ balance?: unknown }>
    return toNumber(rows?.[0]?.balance)
  }

  const ledger = storage.ledger as { get: (key: unknown) => Promise<unknown> } | undefined
  if (!ledger?.get) return 0

  try {
    const val = await ledger.get({ 0: ownerAddress, 1: tokenId })
    return toNumber(val)
  } catch {
    return 0
  }
}

/**
 * Fetch tokens held by owner for an FA2 contract by reading the contract via RPC.
 * Returns tokens with balance > 0.
 */
export async function fetchFa2TokensFromRpc(
  tezos: TezosToolkit,
  contractAddress: string,
  ownerAddress: string,
): Promise<ObjktToken[]> {
  ensureMichelCodecPacker(tezos)
  const contract = await tezos.contract.at(contractAddress)
  const storage = (await contract.storage()) as Record<string, unknown>

  if (await isFa2CollectionEmptyFromStorage(storage)) return []

  const maxTokenId = await resolveFa2MaxTokenIdAsync(storage)
  if (maxTokenId === 0) return []

  const tokens: ObjktToken[] = []
  const contractWithViews = contract as ContractWithViews

  for (let tokenId = 0; tokenId < maxTokenId; tokenId++) {
    try {
      const balance = await readFa2Balance(contractWithViews, storage, ownerAddress, tokenId)
      if (balance > 0) tokens.push(toObjktToken(contractAddress, tokenId, balance))
    } catch {
      // skip token_id
    }
  }

  return tokens
}
