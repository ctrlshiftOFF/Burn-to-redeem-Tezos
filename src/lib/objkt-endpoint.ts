/**
 * Objkt.com GraphQL endpoint por rede.
 * Shadownet e mainnet usam o indexer mainnet (data.objkt.com).
 * Objkt prevê migração para shadownet.objkt.com no futuro.
 */

const MAINNET_OBJKT = 'https://data.objkt.com/v3/graphql'

/**
 * Retorna a URL do Objkt GraphQL para a rede do RPC.
 * Atualmente sempre mainnet Objkt (Shadownet não tem indexer próprio ainda).
 */
export function getObjktGraphqlUrl(rpcUrl: string | undefined): string {
  return MAINNET_OBJKT
}
