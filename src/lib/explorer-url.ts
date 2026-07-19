/**
 * Explorer base URL derived from RPC/network config.
 * Used for factory and operation links (TzKT).
 */

import { getRpcUrl } from './objkt-endpoint';

const RPC_URL = getRpcUrl(
  typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_TEZOS_RPC_URL : undefined,
);

export function getExplorerBaseUrl(): string {
  if (!RPC_URL) return 'https://tzkt.io';
  const u = String(RPC_URL).toLowerCase();
  if (u.includes('shadownet')) return 'https://shadownet.tzkt.io';
  return 'https://tzkt.io';
}

export function getFactoryExplorerUrl(): string {
  const base = getExplorerBaseUrl();
  const addr =
    typeof process !== 'undefined'
      ? process.env.NEXT_PUBLIC_FACTORY_ADDRESS ?? ''
      : '';
  return addr ? `${base}/${addr}` : '';
}
