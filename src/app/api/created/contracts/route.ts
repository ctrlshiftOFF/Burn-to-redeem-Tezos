import { NextRequest, NextResponse } from 'next/server';
import { getObjktGraphqlUrl } from '@/lib/objkt-endpoint';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const OBJKT_GRAPHQL = getObjktGraphqlUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL);
  try {
    const url = new URL(request.url);
    const creator = url.searchParams.get('creator');
    if (!creator) {
      return NextResponse.json({ error: 'Missing creator param' }, { status: 400 });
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
    const json = await res.json();
    if (json.errors?.length) throw new Error(json.errors[0].message);

    const data = json.data;

    // Merge and deduplicate by contract
    const map = new Map<string, any>();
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

    return NextResponse.json(Array.from(map.values()));
  } catch (err: any) {
    console.error('Error fetching created contracts:', err);
    return NextResponse.json({ error: err.message || 'Failed' }, { status: 500 });
  }
}
