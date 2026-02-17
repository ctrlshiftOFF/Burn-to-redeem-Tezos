/**
 * Read FA2 token balances directly from contract storage via RPC.
 * Used when the indexer (TzKT) returns no tokens (e.g. Shadownet does not index token balances).
 *
 * Supports FA2 contracts with:
 * - storage.next_token_id (nat) – next token id to mint
 * - view get_balance(owner: address, token_id: nat): nat
 * (e.g. contracts/output from deploy_fa2.py)
 */

import type { TezosToolkit } from '@taquito/taquito'
import type { ObjktToken } from './objkt'
import { getPlaceholderForTokenId } from './objkt'

const MAX_TOKEN_IDS_WHEN_NO_NEXT = 200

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
  if (typeof val === 'object' && val !== null && 'toNumber' in val) return (val as { toNumber: () => number }).toNumber()
  return Number(val)
}

/**
 * Fetch tokens held by owner for an FA2 contract by reading the contract via RPC.
 * Returns tokens with balance > 0. Uses get_balance view and, if available, next_token_id from storage.
 */
export async function fetchFa2TokensFromRpc(
  tezos: TezosToolkit,
  contractAddress: string,
  ownerAddress: string,
): Promise<ObjktToken[]> {
  const contract = await tezos.contract.at(contractAddress)
  const storage = (await contract.storage()) as Record<string, unknown>

  const maxTokenId = Math.min(toNumber(storage.next_token_id) || MAX_TOKEN_IDS_WHEN_NO_NEXT, MAX_TOKEN_IDS_WHEN_NO_NEXT)

  const tokens: ObjktToken[] = []
  const views = (contract as { views?: Record<string, (args: unknown) => { read: () => Promise<unknown> }> }).views
  const getBalanceView = views?.get_balance ?? views?.getBalance

  if (getBalanceView) {
    for (let tokenId = 0; tokenId < maxTokenId; tokenId++) {
      try {
        const viewResult = getBalanceView({ owner: ownerAddress, token_id: tokenId }) as { read?: () => Promise<unknown>; get?: () => Promise<unknown> }
        const balanceVal = await (typeof viewResult.read === 'function' ? viewResult.read() : (viewResult.get as () => Promise<unknown>)())
        const balance = toNumber(balanceVal)
        if (balance > 0) tokens.push(toObjktToken(contractAddress, tokenId, balance))
      } catch {
        // view failed for this token_id
      }
    }
    return tokens
  }

  // No view: try ledger big_map (key: pair address nat)
  const ledger = storage.ledger as { get: (key: unknown) => Promise<unknown> } | undefined
  if (ledger?.get) {
    for (let tokenId = 0; tokenId < maxTokenId; tokenId++) {
      try {
        const val = await ledger.get({ 0: ownerAddress, 1: tokenId })
        const balance = toNumber(val)
        if (balance > 0) tokens.push(toObjktToken(contractAddress, tokenId, balance))
      } catch {
        // skip
      }
    }
  }

  return tokens
}
