import { NextRequest, NextResponse } from 'next/server';
import { getObjktGraphqlUrl } from '@/lib/objkt-endpoint';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const OBJKT_GRAPHQL = getObjktGraphqlUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL);
  try {
    const contract = request.nextUrl.searchParams.get('contract');
    if (!contract) {
      return NextResponse.json({ error: 'Missing contract param' }, { status: 400 });
    }

    const query = `
      query CollectionTokens($contract: String!) {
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
      body: JSON.stringify({ query, variables: { contract } }),
    });

    if (!res.ok) throw new Error(`objkt responded ${res.status}`);
    const json = await res.json();
    if (json.errors?.length) throw new Error(json.errors[0].message);

    const tokens = (json.data.token ?? []).map((t: any) => ({
      pk: t.pk,
      tokenId: t.token_id,
      name: t.name ?? null,
      thumbnailUri: t.thumbnail_uri ?? null,
      displayUri: t.display_uri ?? null,
      artifactUri: t.artifact_uri ?? null,
      supply: t.supply ?? 0,
      faContract: t.fa_contract,
      collectionName: t.fa?.name ?? null,
      creators: (t.creators ?? []).map((c: any) => c.creator_address),
      holders: (t.holders ?? []).map((h: any) => ({
        address: h.holder_address,
        quantity: Number(h.quantity),
      })),
    }));

    return NextResponse.json(tokens);
  } catch (err: any) {
    console.error('Error fetching collection tokens:', err);
    return NextResponse.json({ error: err.message || 'Failed' }, { status: 500 });
  }
}
