import type { NFTToken } from '@/context/tezos-context'
import { tokenImageCandidates } from '@/lib/objkt'
import { FALLBACK_REWARD_IMAGE } from '@/lib/reward-media-url'

/** Fetch basic reward token display info from Objkt GraphQL. */
export async function fetchRewardTokenDisplay(
  contract: string,
  tokenId: number,
  objktUrl: string,
): Promise<NFTToken | null> {
  const query = `
    query TokenInfo($contract: String!, $tokenId: String!) {
      token(where: { fa_contract: { _eq: $contract }, token_id: { _eq: $tokenId } }, limit: 1) {
        token_id
        name
        thumbnail_uri
        display_uri
        artifact_uri
      }
    }
  `
  const res = await fetch(objktUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { contract, tokenId: String(tokenId) } }),
  })
  const json = await res.json()
  const t = json.data?.token?.[0]
  if (!t) return null

  const candidates = tokenImageCandidates({
    tokenId: t.token_id,
    thumbnailUri: t.thumbnail_uri ?? null,
    displayUri: t.display_uri ?? null,
    artifactUri: t.artifact_uri ?? null,
  })
  const image = candidates[0] ?? FALLBACK_REWARD_IMAGE
  return {
    id: String(t.token_id),
    name: t.name ?? `#${t.token_id}`,
    image,
    imageCandidates: candidates,
  }
}
