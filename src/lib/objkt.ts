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

interface ApiCollectionResponse {
  contract: string
  name: string | null
  logo: string | null
  items: number | null
  editions: number | null
  collectionType: string | null
}

interface ApiTokenResponse {
  pk?: string | number
  tokenId: string | number
  name: string | null
  thumbnailUri?: string | null
  displayUri?: string | null
  artifactUri?: string | null
  supply?: number
  availableEditions?: number
  faContract?: string
  /** Wallet tokens API shape (`/api/wallet/.../tokens`). */
  contractAddress?: string
  collectionName: string | null
  creators?: string[]
  balance?: number
}

function resolveFaContract(token: ApiTokenResponse): string {
  return (token.faContract ?? token.contractAddress ?? '').trim()
}

function mapHeldTokenFromApi(token: ApiTokenResponse): ObjktHeldToken {
  const quantity = Number(token.balance ?? 0)
  const supply = Number(token.supply ?? quantity)
  const tokenId = String(token.tokenId ?? '')
  return {
    pk: Number(token.pk ?? tokenId) || 0,
    tokenId,
    name: token.name ?? null,
    thumbnailUri: ipfsToHttp(token.thumbnailUri) ?? null,
    displayUri: ipfsToHttp(token.displayUri) ?? null,
    artifactUri: ipfsToHttp(token.artifactUri) ?? null,
    supply,
    availableEditions: Number(token.availableEditions ?? supply),
    faContract: resolveFaContract(token),
    collectionName: token.collectionName ?? null,
    creatorAddresses: token.creators ?? [],
    quantity,
  }
}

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
  /** Token thumbnail, only when it is a different image from `logo`. */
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

/** Extract the IPFS CID from an `ipfs://` URI, gateway URL, or objkt Shadownet CDN path. */
function ipfsCid(uri: string | null | undefined): string | null {
  if (!uri) return null
  if (uri.startsWith('ipfs://')) return uri.slice(7).replace(/^ipfs\//, '').split('/')[0]
  const ipfsMatch = uri.match(/\/ipfs\/([^/?#]+)/)
  if (ipfsMatch) return ipfsMatch[1]
  const objktMatch = uri.match(/\/assets-shadownet\/([^/?#]+)/)
  return objktMatch ? objktMatch[1] : null
}

/** Build an objkt Shadownet CDN URL for a CID + variant (e.g. display, artifact, thumb288). */
function objktShadownetUrl(cid: string, variant: 'display' | 'artifact' | 'thumb288'): string {
  return `${OBJKT_SHADOWNET_CDN}/${cid}/${variant}`
}

/**
 * Gateway that returns the original IPFS bytes.
 * Objkt's CDN rewrites GIFs into animated WebP, which mobile Safari rejects.
 * ipfs.io answers 429 for these Shadownet CIDs.
 */
const ORIGINAL_IPFS_GATEWAY = 'https://gateway.pinata.cloud/ipfs'

/** Mobile only. Puts the raw artifact ahead of the Objkt CDN list. Desktop keeps the original order. */
export function withOriginalIpfsFirst(candidates: string[]): string[] {
  const cid = candidates.map(url => ipfsCid(url)).find((value): value is string => Boolean(value))
  if (!cid) return candidates
  const raw = `${ORIGINAL_IPFS_GATEWAY}/${cid}`
  return [raw, ...candidates.filter(url => url !== raw)]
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
    // Artifact is the original file (often the GIF). Display is a still poster.
    if (artifactCid) push(objktShadownetUrl(artifactCid, 'artifact'))
    if (displayCid) push(objktShadownetUrl(displayCid, 'display'))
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

/**
 * Ordered logo URLs for a collection card.
 * On Shadownet the CID is loaded from objkt's CDN (public gateways 429 or
 * time out, and a repeated ipfs.io URL leaves the broken `<img>` on screen).
 * The local SVG is always last so the thumbnail never stays on the alt text.
 */
export function collectionImageCandidates(collection: {
  logo?: string | null
  previewUri?: string | null
}): string[] {
  const out: string[] = []
  const push = (url: string | null | undefined) => {
    if (url && !out.includes(url)) out.push(url)
  }
  const sources = [collection.logo, collection.previewUri]

  if (isShadownet(RPC_URL)) {
    for (const uri of sources) {
      const cid = ipfsCid(uri)
      if (!cid) continue
      push(objktShadownetUrl(cid, 'artifact'))
      push(objktShadownetUrl(cid, 'thumb288'))
    }
  }

  for (const uri of sources) push(ipfsToHttp(uri))
  push(PLACEHOLDER_TOKEN_IMAGE)
  return out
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

async function fetchApiJson<T>(input: string): Promise<T> {
  const res = await fetch(input, { cache: 'no-store' })
  if (!res.ok) {
    let message = `API responded ${res.status}`
    try {
      const payload = (await res.json()) as { error?: string }
      if (payload?.error) message = payload.error
    } catch {
      // Keep default message when response isn't JSON.
    }
    throw new Error(message)
  }
  return (await res.json()) as T
}

async function fetchCollectionsFromApi(address: string): Promise<ObjktCollection[]> {
  const collections = await fetchApiJson<ApiCollectionResponse[]>(
    `/api/created/contracts?creator=${encodeURIComponent(address)}`,
  )
  return collections.map((collection) => ({
    contract: collection.contract,
    name: collection.name ?? null,
    logo: ipfsToHttp(collection.logo) ?? null,
    items: Number(collection.items ?? 0),
    editions: Number(collection.editions ?? 0),
    collectionType: collection.collectionType ?? null,
    type: 'fa2',
    floorPrice: null,
    creatorAddress: null,
    timestamp: null,
    previewUri: null,
  }))
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

/**
 * Collections (FA2 contracts) created by `address`.
 * Uses the `fa` entity with `creator_address` filter.
 */
export async function fetchCreatedCollections(address: string): Promise<ObjktCollection[]> {
  return fetchCollectionsFromApi(address)
}

/**
 * Collections where `address` is listed as a token creator (via `token_creator`).
 * Useful when the user minted tokens in a shared/open collection.
 */
export async function fetchCreatorCollections(address: string): Promise<ObjktCollection[]> {
  return fetchCollectionsFromApi(address)
}

/**
 * Merge both sources – collections created AND collections where user is token creator.
 * Deduplicated by contract address.
 */
export async function fetchAllUserCollections(address: string): Promise<ObjktCollection[]> {
  return fetchCollectionsFromApi(address)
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
  void userAddress
  const tokens = await fetchApiJson<ApiTokenResponse[]>(
    `/api/created/tokens?contract=${encodeURIComponent(contract)}`,
  )
  return tokens.slice(0, limit).map((token) => ({
    pk: Number(token.pk),
    tokenId: String(token.tokenId ?? ''),
    name: token.name ?? null,
    thumbnailUri: ipfsToHttp(token.thumbnailUri) ?? null,
    displayUri: ipfsToHttp(token.displayUri) ?? null,
    artifactUri: ipfsToHttp(token.artifactUri) ?? null,
    supply: Number(token.supply ?? 0),
    availableEditions: Number(token.availableEditions ?? 0),
    faContract: token.faContract ?? '',
    collectionName: token.collectionName ?? null,
    creatorAddresses: token.creators ?? [],
  }))
}

/**
 * Tokens held by an address (with quantity > 0).
 */
export async function fetchHeldTokens(address: string, limit = 500): Promise<ObjktHeldToken[]> {
  const tokens = await fetchApiJson<ApiTokenResponse[]>(
    `/api/wallet/${encodeURIComponent(address)}/tokens`,
  )
  return tokens.slice(0, limit).map(mapHeldTokenFromApi)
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
