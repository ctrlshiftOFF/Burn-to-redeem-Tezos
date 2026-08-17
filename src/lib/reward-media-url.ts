/**
 * Normalize NFT display/thumbnail URIs from Objkt and on-chain metadata for use in <img src>.
 * Prefer HTTPS gateways that tend to work better than ipfs.io from browsers.
 */

/** Same-origin placeholder — public IPFS / placekitten often hang or 404 on Shadownet. */
export const FALLBACK_REWARD_IMAGE = '/flame-svgrepo-com.svg'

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

  // Same-origin assets (e.g. /flame-svgrepo-com.svg) must not be rewritten to a remote placeholder.
  if (raw.startsWith('/')) return raw

  return FALLBACK_REWARD_IMAGE
}

/** Ordered img src list: token candidates, primary image, then the local SVG. */
export function rewardMediaCandidates(token: {
  image?: string | null
  imageCandidates?: string[]
}): string[] {
  const out: string[] = []
  const push = (url: string | null | undefined) => {
    if (!url?.trim()) return
    const normalized = normalizeRewardMediaUrl(url)
    if (!out.includes(normalized)) out.push(normalized)
  }
  for (const candidate of token.imageCandidates ?? []) push(candidate)
  push(token.image)
  push(FALLBACK_REWARD_IMAGE)
  return out
}
