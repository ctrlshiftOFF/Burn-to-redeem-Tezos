import { describe, expect, it } from 'vitest'
import { getRpcUrl, isShadownet } from './objkt-endpoint'
import { collectionImageCandidates, PLACEHOLDER_TOKEN_IMAGE } from './objkt'

const CID = 'bafkreidh7rly3hoqf73g23lnx22mznma4fqx3xkhmcn6umrhm4f4fwra4y'
const LOGO = `ipfs://${CID}`
const ON_SHADOWNET = isShadownet(getRpcUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL))

describe('collectionImageCandidates', () => {
  it('does not repeat the logo and always ends on the local svg', () => {
    const urls = collectionImageCandidates({
      logo: LOGO,
      previewUri: `https://ipfs.io/ipfs/${CID}`,
    })
    expect(new Set(urls).size).toBe(urls.length)
    expect(urls.at(-1)).toBe(PLACEHOLDER_TOKEN_IMAGE)
    expect(urls.filter((url) => url.includes('ipfs.io'))).toHaveLength(1)
  })

  it('prefers the Shadownet CDN thumbnail when that network is active', () => {
    const urls = collectionImageCandidates({ logo: LOGO, previewUri: null })
    if (ON_SHADOWNET) {
      expect(urls[0]).toBe(
        `https://assets.shadownet.objkt.media/file/assets-shadownet/${CID}/artifact`,
      )
      expect(urls[1]).toBe(
        `https://assets.shadownet.objkt.media/file/assets-shadownet/${CID}/thumb288`,
      )
    } else {
      expect(urls[0]).toBe(`https://ipfs.io/ipfs/${CID}`)
    }
    expect(urls.at(-1)).toBe(PLACEHOLDER_TOKEN_IMAGE)
  })

  it('uses only the placeholder when the collection has no image', () => {
    expect(collectionImageCandidates({ logo: null, previewUri: null })).toEqual([
      PLACEHOLDER_TOKEN_IMAGE,
    ])
  })
})
