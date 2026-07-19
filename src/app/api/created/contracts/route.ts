import { NextRequest, NextResponse } from 'next/server';
import { getObjktGraphqlUrl, getRpcUrl } from '@/lib/objkt-endpoint';
import { isValidTezosAddress } from '@/lib/tezos-address';
import {
  cacheControlHeader,
  checkRateLimit,
  getCachedJson,
  setCachedJson,
} from '@/lib/api-protection';

export const dynamic = 'force-dynamic';
const CACHE_TTL_MS = 15_000;
const CACHE_TTL_SEC = 15;

interface ObjktFaCollection {
  contract: string;
  name: string | null;
  logo: string | null;
  items: number | null;
  editions: number | null;
  collection_type: string | null;
}

interface ObjktCreatorTokenRef {
  token?: {
    fa?: ObjktFaCollection | null;
  } | null;
}

interface ObjktCreatedContractsResponse {
  data?: {
    created?: ObjktFaCollection[];
    as_creator?: ObjktCreatorTokenRef[];
  };
  errors?: { message: string }[];
}

interface CreatedContractPayload {
  contract: string;
  name: string | null;
  logo: string | null;
  items: number | null;
  editions: number | null;
  collectionType: string | null;
}

export async function GET(request: NextRequest) {
  const OBJKT_GRAPHQL = getObjktGraphqlUrl(getRpcUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL));
  const rate = checkRateLimit(request, 'api-created-contracts', { limit: 30 });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } },
    );
  }

  try {
    const url = new URL(request.url);
    const creator = url.searchParams.get('creator');
    if (!creator) {
      return NextResponse.json({ error: 'Missing creator param' }, { status: 400 });
    }
    if (!isValidTezosAddress(creator)) {
      return NextResponse.json({ error: 'Invalid creator address' }, { status: 400 });
    }

    const cacheKey = `created-contracts:${creator.toLowerCase()}`;
    const cached = getCachedJson<unknown[]>(cacheKey);
    if (cached) {
      return NextResponse.json(cached, {
        headers: { 'Cache-Control': cacheControlHeader(CACHE_TTL_SEC), 'X-Cache': 'HIT' },
      });
    }

    // Query collections created by address + collections where address is token creator
    const query = `
      query CreatedContracts($address: String!) {
        created: fa(where: { creator_address: { _eq: $address }, type: { _eq: "fa2" } }, limit: 500) {
          contract
          name
          logo
          items
          editions
          collection_type
        }
        as_creator: token_creator(where: { creator_address: { _eq: $address } }, limit: 500) {
          token {
            fa_contract
            fa {
              contract
              name
              logo
              items
              editions
              collection_type
            }
          }
        }
      }
    `;

    const res = await fetch(OBJKT_GRAPHQL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables: { address: creator } }),
    });

    if (!res.ok) throw new Error(`objkt responded ${res.status}`);
    const json = (await res.json()) as ObjktCreatedContractsResponse;
    if (json.errors?.length) throw new Error(json.errors[0].message);

    const data = json.data ?? {};

    // Merge and deduplicate by contract
    const map = new Map<string, CreatedContractPayload>();
    for (const fa of data.created ?? []) {
      map.set(fa.contract, {
        contract: fa.contract,
        name: fa.name,
        logo: fa.logo,
        items: fa.items,
        editions: fa.editions,
        collectionType: fa.collection_type,
      });
    }
    for (const tc of data.as_creator ?? []) {
      const fa = tc.token?.fa;
      if (fa && !map.has(fa.contract)) {
        map.set(fa.contract, {
          contract: fa.contract,
          name: fa.name,
          logo: fa.logo,
          items: fa.items,
          editions: fa.editions,
          collectionType: fa.collection_type,
        });
      }
    }

    const payload = Array.from(map.values());
    setCachedJson(cacheKey, payload, CACHE_TTL_MS);
    return NextResponse.json(payload, {
      headers: { 'Cache-Control': cacheControlHeader(CACHE_TTL_SEC), 'X-Cache': 'MISS' },
    });
  } catch (err: unknown) {
    console.error('Error fetching created contracts:', err);
    return NextResponse.json({ error: 'Failed to fetch created contracts' }, { status: 500 });
  }
}
