import { NextRequest, NextResponse } from 'next/server';
import { getObjktGraphqlUrl } from '@/lib/objkt-endpoint';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: { address: string } }
) {
  const { address } = params;
  const OBJKT_GRAPHQL = getObjktGraphqlUrl(process.env.NEXT_PUBLIC_TEZOS_RPC_URL);

  try {
    const query = `
      query WalletTokens($address: String!) {
        token_holder(where: { holder_address: { _eq: $address }, quantity: { _gt: "0" } }, order_by: { last_incremented_at: desc }, limit: 500) {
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
              contract
            }
            creators {
              creator_address
            }
          }
        }
      }
    `;

    const res = await fetch(OBJKT_GRAPHQL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables: { address } }),
    });

    if (!res.ok) throw new Error(`objkt responded ${res.status}`);
    const json = await res.json();
    if (json.errors?.length) throw new Error(json.errors[0].message);

    const tokens = (json.data.token_holder ?? []).map((th: any) => {
      const t = th.token;
      return {
        contractAddress: t.fa_contract ?? t.fa?.contract ?? '',
        tokenId: t.token_id,
        name: t.name ?? null,
        symbol: null,
        thumbnailUri: t.thumbnail_uri ?? t.display_uri ?? t.artifact_uri ?? null,
        balance: Number(th.quantity ?? 0),
        creators: (t.creators ?? []).map((c: any) => c.creator_address),
        collectionName: t.fa?.name ?? null,
      };
    });

    return NextResponse.json(tokens);
  } catch (error: any) {
    console.error('Error fetching tokens:', error);
    return NextResponse.json(
      { error: 'Failed to fetch tokens for wallet' },
      { status: 500 }
    );
  }
}
