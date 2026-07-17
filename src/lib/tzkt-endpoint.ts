import { getRpcUrl } from '@/lib/objkt-endpoint'

const MAINNET_TZKT_API = 'https://api.tzkt.io'
const SHADOWNET_TZKT_API = 'https://api.shadownet.tzkt.io'

export function getTzktApiBaseUrl(rpcUrl: string | undefined): string {
  const normalizedRpc = getRpcUrl(rpcUrl).toLowerCase()
  if (normalizedRpc.includes('mainnet')) return MAINNET_TZKT_API
  if (normalizedRpc.includes('shadownet') || normalizedRpc.includes('teztnets')) return SHADOWNET_TZKT_API
  return MAINNET_TZKT_API
}
