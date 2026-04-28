/**
 * Normalize NFT display/thumbnail URIs from Objkt and on-chain metadata for use in <img src>.
 * Prefer HTTPS gateways that tend to work better than ipfs.io from browsers.
 */

export const FALLBACK_REWARD_IMAGE = 'https://placekitten.com/200/200'

/** Primary IPFS gateway (Cloudflare often succeeds when ipfs.io is slow or blocked). */
const IPFS_GATEWAY = 'https://cloudflare-ipfs.com'

export function normalizeRewardMediaUrl(uri: string | null | undefined): string {
  if (!uri?.trim()) return FALLBACK_REWARD_IMAGE
  const raw = uri.trim()

  if (raw.startsWith('ipfs://')) {
    const path = raw.slice(7).replace(/^\/+/, '').replace(/^ipfs\/?/, '')
    return `${IPFS_GATEWAY}/ipfs/${path}`
  }

  if (raw.startsWith('ipfs/')) {
    return `${IPFS_GATEWAY}/${raw}`
  }

  if (raw.startsWith('/ipfs/')) {
    return `${IPFS_GATEWAY}${raw}`
  }

  if (raw.startsWith('//')) {
    return `https:${raw}`
  }

  if (/^https?:\/\//i.test(raw)) {
    return raw
  }

  return FALLBACK_REWARD_IMAGE
}
