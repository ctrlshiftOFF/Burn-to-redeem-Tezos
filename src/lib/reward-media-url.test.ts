import { describe, expect, it } from 'vitest'
import {
  FALLBACK_REWARD_IMAGE,
  normalizeRewardMediaUrl,
  rewardMediaCandidates,
} from './reward-media-url'

describe('normalizeRewardMediaUrl', () => {
  it('keeps same-origin placeholder paths', () => {
    expect(normalizeRewardMediaUrl('/flame-svgrepo-com.svg')).toBe('/flame-svgrepo-com.svg')
  })

  it('rewrites ipfs:// to the Cloudflare gateway', () => {
    expect(normalizeRewardMediaUrl('ipfs://QmHash/file.png')).toBe(
      'https://cloudflare-ipfs.com/ipfs/QmHash/file.png',
    )
  })

  it('passes through https URLs', () => {
    expect(normalizeRewardMediaUrl('https://assets.shadownet.objkt.media/file/x')).toBe(
      'https://assets.shadownet.objkt.media/file/x',
    )
  })
})

describe('rewardMediaCandidates', () => {
  it('walks token candidates then the local SVG', () => {
    expect(
      rewardMediaCandidates({
        image: 'https://cdn.example/a.png',
        imageCandidates: ['https://cdn.example/a.png', 'ipfs://QmHash'],
      }),
    ).toEqual([
      'https://cdn.example/a.png',
      'https://cloudflare-ipfs.com/ipfs/QmHash',
      FALLBACK_REWARD_IMAGE,
    ])
  })
})
