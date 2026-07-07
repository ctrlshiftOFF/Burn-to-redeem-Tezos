/**
 * objkt.com public API v3 – GraphQL client (mainnet and Shadownet via getObjktGraphqlUrl).
 * Limits: 120 req/min (Objkt), max 500 results per query (paginate by last pk/id)
 */

import { getObjktGraphqlUrl, getRpcUrl, isShadownet } from './objkt-endpoint'

const RPC_URL = getRpcUrl(
  typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_TEZOS_RPC_URL : undefined,
)

function objktGraphql(): string {
  return getObjktGraphqlUrl(RPC_URL)
}

/** Burn wallet address used by Objkt to attribute burned editions (mainnet). If Shadownet totals look wrong, verify in Objkt explorer/docs. */
const BURN_ADDRESS = 'tz1burnburnburnburnburnburnburjAYjjX'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ObjktCollection {
  contract: string
  name: string | null
  logo: string | null
  items: number
  editions: number
  collectionType: string | null
  type: string // fa2 | fa1.2
  floorPrice: number | null
  creatorAddress: string | null
  timestamp: string | null
  // first token thumbnail as fallback when logo is missing
  previewUri: string | null
}

export interface ObjktToken {
  pk: number
  tokenId: string
  name: string | null
  thumbnailUri: string | null
  displayUri: string | null
  artifactUri: string | null
  supply: number
  /** Editions still in circulation (supply minus burned) */
  availableEditions: number
  faContract: string
  collectionName: string | null
  /** Addresses of creators (for collaborative: show only tokens you co-created) */
  creatorAddresses: string[]
}

export interface ObjktHeldToken extends ObjktToken {
  quantity: number
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Convert ipfs:// URIs to an HTTP gateway URL */
export function ipfsToHttp(uri: string | null | undefined): string | null {
  if (!uri) return null
  if (uri.startsWith('ipfs://')) {
    return `https://ipfs.io/ipfs/${uri.slice(7)}`
  }
  return uri
}

/**
 * objkt media CDN for Shadownet. The original IPFS CIDs of testnet tokens are
 * NOT pinned on public IPFS gateways (ipfs.io/dweb.link time out), but objkt
 * serves them from its own CDN at this host.
 */
const OBJKT_SHADOWNET_CDN = 'https://assets.shadownet.objkt.media/file/assets-shadownet'

/** Extract the IPFS CID from an `ipfs://` URI or an `https://.../ipfs/<cid>` gateway URL. */
function ipfsCid(uri: string | null | undefined): string | null {
  if (!uri) return null
  if (uri.startsWith('ipfs://')) return uri.slice(7).replace(/^ipfs\//, '').split('/')[0]
  const match = uri.match(/\/ipfs\/([^/?#]+)/)
  return match ? match[1] : null
}

/** Build an objkt Shadownet CDN URL for a CID + variant (e.g. display, artifact, thumb288). */
function objktShadownetUrl(cid: string, variant: 'display' | 'artifact' | 'thumb288'): string {
  return `${OBJKT_SHADOWNET_CDN}/${cid}/${variant}`
}

/** Placeholder when token has no image (e.g. Shadownet FA2 without metadata). */
export const PLACEHOLDER_TOKEN_IMAGE = '/flame-svgrepo-com.svg'
/** Second placeholder for alternate token (e.g. token #1). */
export const PLACEHOLDER_TOKEN_IMAGE_2 = '/flame-svgrepo-com.svg'

/** Placeholder by token index (0 = first image, 1 = second, 2+ = alternate). */
export function getPlaceholderForTokenId(tokenId: string | number): string {
  const id = typeof tokenId === 'string' ? parseInt(tokenId, 10) : tokenId
  return Number.isNaN(id) || id % 2 === 0 ? PLACEHOLDER_TOKEN_IMAGE : PLACEHOLDER_TOKEN_IMAGE_2
}

/**
 * Ordered list of candidate image URLs for a token, best first.
 * On Shadownet, objkt's CDN is tried first (public IPFS gateways don't have
 * testnet content); on mainnet, public IPFS gateways are used. The last
 * candidate is always a local placeholder so something always renders.
 */
export function tokenImageCandidates(token: {
  tokenId?: string | number
  thumbnailUri?: string | null
  displayUri?: string | null
  artifactUri?: string | null
}): string[] {
  const out: string[] = []
  const push = (url: string | null | undefined) => {
    if (url && !out.includes(url)) out.push(url)
  }

  if (isShadownet(RPC_URL)) {
    const displayCid = ipfsCid(token.displayUri)
    const artifactCid = ipfsCid(token.artifactUri)
    const thumbCid = ipfsCid(token.thumbnailUri)
    if (displayCid) push(objktShadownetUrl(displayCid, 'display'))
    if (artifactCid) push(objktShadownetUrl(artifactCid, 'artifact'))
    if (thumbCid) push(objktShadownetUrl(thumbCid, 'thumb288'))
  }

  // Public IPFS gateways (primary on mainnet, last-resort on Shadownet).
  push(ipfsToHttp(token.thumbnailUri))
  push(ipfsToHttp(token.displayUri))
  push(ipfsToHttp(token.artifactUri))

  push(getPlaceholderForTokenId(token.tokenId ?? 0))
  return out
}

/** Pick the best image URI for display; falls back to placeholder if none. */
export function pickImageUri(token: { thumbnailUri?: string | null; displayUri?: string | null; artifactUri?: string | null; tokenId?: string | number }): string {
  return tokenImageCandidates(token)[0] ?? PLACEHOLDER_TOKEN_IMAGE
}

async function gql<T = any>(query: string, variables: Record<string, any> = {}): Promise<T> {
  const res = await fetch(objktGraphql(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`objkt API responded ${res.status}: ${text}`)
  }

  const json = await res.json()
  if (json.errors?.length) {
    throw new Error(`objkt GraphQL error: ${json.errors[0].message}`)
  }
  return json.data
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

/**
 * Collections (FA2 contracts) created by `address`.
 * Uses the `fa` entity with `creator_address` filter.
 */
export async function fetchCreatedCollections(address: string): Promise<ObjktCollection[]> {
  const query = `
    query CreatedCollections($address: String!) {
      fa(where: { creator_address: { _eq: $address }, type: { _eq: "fa2" } }, order_by: { timestamp: desc }, limit: 500) {
        contract
        name
        logo
        items
        editions
        collection_type
        type
        floor_price
        creator_address
        timestamp
        tokens(limit: 1, order_by: { pk: asc }) {
          thumbnail_uri
          display_uri
        }
      }
    }
  `
  const data = await gql<{ fa: any[] }>(query, { address })
  return (data.fa ?? []).map(mapCollection)
}

/**
 * Collections where `address` is listed as a token creator (via `token_creator`).
 * Useful when the user minted tokens in a shared/open collection.
 */
export async function fetchCreatorCollections(address: string): Promise<ObjktCollection[]> {
  const query = `
    query CreatorCollections($address: String!) {
      token_creator(where: { creator_address: { _eq: $address } }, limit: 500) {
        token {
          fa_contract
          fa {
            contract
            name
            logo
            items
            editions
            collection_type
            type
            floor_price
            creator_address
            timestamp
            tokens(limit: 1, order_by: { pk: asc }) {
              thumbnail_uri
              display_uri
            }
          }
        }
      }
    }
  `
  const data = await gql<{ token_creator: any[] }>(query, { address })

  // Deduplicate by contract
  const seen = new Set<string>()
  const collections: ObjktCollection[] = []
  for (const tc of data.token_creator ?? []) {
    const fa = tc.token?.fa
    if (!fa || seen.has(fa.contract)) continue
    seen.add(fa.contract)
    collections.push(mapCollection(fa))
  }
  return collections
}

/**
 * Merge both sources – collections created AND collections where user is token creator.
 * Deduplicated by contract address.
 */
export async function fetchAllUserCollections(address: string): Promise<ObjktCollection[]> {
  const [created, creator] = await Promise.all([
    fetchCreatedCollections(address),
    fetchCreatorCollections(address),
  ])

  const map = new Map<string, ObjktCollection>()
  for (const c of [...created, ...creator]) {
    if (!map.has(c.contract)) map.set(c.contract, c)
  }
  return Array.from(map.values())
}

/**
 * Tokens in a specific collection/contract.
 * Includes burn-address holders to compute available editions
 * and excludes tokens that are 100% burned.
 */
export async function fetchCollectionTokens(
  contract: string,
  limit = 500,
  userAddress?: string | null,
): Promise<ObjktToken[]> {
  const query = `
    query CollectionTokens($contract: String!, $burnAddress: String!, $limit: Int!) {
      token(where: { fa_contract: { _eq: $contract } }, order_by: { token_id: asc }, limit: $limit) {
        pk
        token_id
        name
        thumbnail_uri
        display_uri
        artifact_uri
        supply
        fa_contract
        fa {
          name
        }
        creators {
          creator_address
        }
        holders(where: { holder_address: { _eq: $burnAddress }, quantity: { _gt: "0" } }) {
          quantity
        }
      }
    }
  `
  const data = await gql<{ token: any[] }>(query, { contract, burnAddress: BURN_ADDRESS, limit })

  return (data.token ?? [])
    .map(t => {
      const burned = Number(t.holders?.[0]?.quantity ?? 0)
      return mapToken(t, burned)
    })
    // Hide tokens where all editions are burned
    .filter(t => t.availableEditions > 0)
}

/**
 * Tokens held by an address (with quantity > 0).
 */
export async function fetchHeldTokens(address: string, limit = 500): Promise<ObjktHeldToken[]> {
  const query = `
    query HeldTokens($address: String!, $limit: Int!) {
      token_holder(where: { holder_address: { _eq: $address }, quantity: { _gt: "0" } }, order_by: { last_incremented_at: desc }, limit: $limit) {
        quantity
        token {
          pk
          token_id
          name
          thumbnail_uri
          display_uri
          artifact_uri
          supply
          fa_contract
          fa {
            name
          }
          creators {
            creator_address
          }
        }
      }
    }
  `
  const data = await gql<{ token_holder: any[] }>(query, { address, limit })
  return (data.token_holder ?? []).map((th: any) => ({
    ...mapToken(th.token, 0),
    quantity: Number(th.quantity ?? 0),
  }))
}

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function mapCollection(fa: any): ObjktCollection {
  const firstToken = fa.tokens?.[0]
  const preview = firstToken
    ? pickImageUri({
        thumbnailUri: firstToken.thumbnail_uri ?? null,
        displayUri: firstToken.display_uri ?? null,
      })
    : null
  return {
    contract: fa.contract,
    name: fa.name ?? null,
    logo: ipfsToHttp(fa.logo) ?? null,
    items: fa.items ?? 0,
    editions: fa.editions ?? 0,
    collectionType: fa.collection_type ?? null,
    type: fa.type ?? 'fa2',
    floorPrice: fa.floor_price ?? null,
    creatorAddress: fa.creator_address ?? null,
    timestamp: fa.timestamp ?? null,
    previewUri: preview,
  }
}

function mapToken(t: any, burned = 0): ObjktToken {
  const supply = t.supply ?? 0
  const creatorAddresses = (t.creators ?? []).map((c: any) => c.creator_address).filter(Boolean)
  return {
    pk: t.pk,
    tokenId: String(t.token_id ?? ''),
    name: t.name ?? null,
    thumbnailUri: ipfsToHttp(t.thumbnail_uri) ?? null,
    displayUri: ipfsToHttp(t.display_uri) ?? null,
    artifactUri: ipfsToHttp(t.artifact_uri) ?? null,
    supply,
    availableEditions: Math.max(0, supply - burned),
    faContract: t.fa_contract ?? '',
    collectionName: t.fa?.name ?? null,
    creatorAddresses,
  }
}
