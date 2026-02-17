/**
 * Objkt.com GraphQL endpoint por rede.
 * Mainnet: Objkt (data.objkt.com).
 * Shadownet: TzKT (api.shadownet.tzkt.io) – used to list collections and tokens.
 */

const MAINNET_OBJKT = 'https://data.objkt.com/v3/graphql'
const SHADOWNET_TZKT = 'https://api.shadownet.tzkt.io'

/**
 * Indica se o RPC aponta para Shadownet (testnet).
 * Mainnet (ex.: mainnet.api.tez.ie) deve usar Objkt; Shadownet usa TzKT.
 */
export function isShadownet(rpcUrl: string | undefined): boolean {
  if (!rpcUrl || !rpcUrl.trim()) return false
  const u = rpcUrl.toLowerCase()
  if (u.includes('mainnet')) return false
  return u.includes('shadownet') || u.includes('teztnets')
}

/**
 * Returns the TzKT API base URL for the RPC network, or null if not Shadownet.
 */
export function getTzktApiBase(rpcUrl: string | undefined): string | null {
  return isShadownet(rpcUrl) ? SHADOWNET_TZKT : null
}

/**
 * Retorna a URL do Objkt GraphQL. Usado apenas em mainnet (em Shadownet usamos TzKT).
 */
export function getObjktGraphqlUrl(rpcUrl: string | undefined): string {
  return MAINNET_OBJKT
}
