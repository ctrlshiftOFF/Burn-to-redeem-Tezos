import { getRpcUrl, isShadownet } from '@/lib/objkt-endpoint'

export const SITE_LINKS = {
  x: 'https://x.com/ctrlshiftoff',
  github: 'https://github.com/ctrlshiftOFF/Burn-to-redeem-Tezos',
} as const

export function getNetworkLabel(rpcUrl?: string): string {
  return isShadownet(getRpcUrl(rpcUrl)) ? 'Shadownet' : 'Mainnet'
}
