import { NextRequest, NextResponse } from 'next/server';
import { getObjktGraphqlUrl, getRpcUrl } from '@/lib/objkt-endpoint';
import { isValidKt1Address } from '@/lib/tezos-address';
import {
  cacheControlHeader,
  checkRateLimit,
  getCachedJson,
  setCachedJson,
} from '@/lib/api-protection';

export const dynamic = 'force-dynamic';
const BURN_ADDRESS = 'tz1burnburnburnburnburnburnburjAYjjX';
const CACHE_TTL_MS = 15_000;
const CACHE_TTL_SEC = 15;

export async function GET(request: NextRequest) {
  const OBJKT_GRAPHQL = getObjktGraphqlUrl(getRpcUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL));
  const rate = checkRateLimit(request, 'api-created-tokens', { limit: 30 });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } },
    );
  }

  try {
    const contract = request.nextUrl.searchParams.get('contract');
    if (!contract) {
      return NextResponse.json({ error: 'Missing contract param' }, { status: 400 });
    }
    if (!isValidKt1Address(contract)) {
      return NextResponse.json({ error: 'Invalid contract address' }, { status: 400 });
    }

    const cacheKey = `created-tokens:${contract.toLowerCase()}`;
    const cached = getCachedJson<unknown[]>(cacheKey);
    if (cached) {
      return NextResponse.json(cached, {
        headers: { 'Cache-Control': cacheControlHeader(CACHE_TTL_SEC), 'X-Cache': 'HIT' },
      });
    }

    const query = `
      query CollectionTokens($contract: String!, $burnAddress: String!) {
        token(where: { fa_contract: { _eq: $contract } }, order_by: { token_id: asc }, limit: 500) {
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
          burned: holders(where: { holder_address: { _eq: $burnAddress }, quantity: { _gt: "0" } }) {
            quantity
          }
          holders(where: { quantity: { _gt: "0" } }) {
            holder_address
            quantity
          }
        }
      }
    `;

    const res = await fetch(OBJKT_GRAPHQL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables: { contract, burnAddress: BURN_ADDRESS } }),
    });

    if (!res.ok) throw new Error(`objkt responded ${res.status}`);
    const json = await res.json();
    if (json.errors?.length) throw new Error(json.errors[0].message);

    const tokens = (json.data.token ?? [])
      .map((t: any) => {
        const burned = Number(t.burned?.[0]?.quantity ?? 0);
        const supply = Number(t.supply ?? 0);
        const availableEditions = Math.max(0, supply - burned);
        return {
          pk: t.pk,
          tokenId: t.token_id,
          name: t.name ?? null,
          thumbnailUri: t.thumbnail_uri ?? null,
          displayUri: t.display_uri ?? null,
          artifactUri: t.artifact_uri ?? null,
          supply,
          availableEditions,
          faContract: t.fa_contract,
          collectionName: t.fa?.name ?? null,
          creators: (t.creators ?? []).map((c: any) => c.creator_address),
          holders: (t.holders ?? []).map((h: any) => ({
            address: h.holder_address,
            quantity: Number(h.quantity),
          })),
        };
      })
      .filter((t: { availableEditions: number }) => t.availableEditions > 0);

    setCachedJson(cacheKey, tokens, CACHE_TTL_MS);
    return NextResponse.json(tokens, {
      headers: { 'Cache-Control': cacheControlHeader(CACHE_TTL_SEC), 'X-Cache': 'MISS' },
    });
  } catch (err: any) {
    console.error('Error fetching collection tokens:', err);
    return NextResponse.json({ error: err.message || 'Failed' }, { status: 500 });
  }
}
