/**
 * Objkt.com GraphQL endpoint per network (v3; same schema family on mainnet and Shadownet).
 * Mainnet: https://data.objkt.com/v3/graphql
 * Shadownet: https://data.shadownet.objkt.com/v3/graphql
 *
 * Override with NEXT_PUBLIC_OBJKT_GRAPHQL_URL when experimenting (optional).
 */

const MAINNET_OBJKT = 'https://data.objkt.com/v3/graphql'
const SHADOWNET_OBJKT = 'https://data.shadownet.objkt.com/v3/graphql'
export const DEFAULT_TEZOS_RPC_URL = 'https://rpc.shadownet.teztnets.com'

/**
 * Normalized RPC URL with a safe default for this project (Shadownet).
 */
export function getRpcUrl(rpcUrl: string | undefined): string {
  const trimmed = rpcUrl?.trim()
  return trimmed && trimmed.length > 0 ? trimmed : DEFAULT_TEZOS_RPC_URL
}

/**
 * True when RPC URL points to Shadownet / Tezos testnets (not mainnet).
 */
export function isShadownet(rpcUrl: string | undefined): boolean {
  const u = getRpcUrl(rpcUrl).toLowerCase()
  if (u.includes('mainnet')) return false
  return u.includes('shadownet') || u.includes('teztnets')
}

/**
 * Objkt GraphQL URL for the active network.
 * Uses NEXT_PUBLIC_OBJKT_GRAPHQL_URL when set; otherwise mainnet vs Shadownet from RPC URL.
 */
export function getObjktGraphqlUrl(rpcUrl: string | undefined): string {
  const override =
    typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_OBJKT_GRAPHQL_URL?.trim() : undefined
  if (override) return override
  return isShadownet(rpcUrl) ? SHADOWNET_OBJKT : MAINNET_OBJKT
}
