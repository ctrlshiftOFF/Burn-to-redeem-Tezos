import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const contract = request.nextUrl.searchParams.get('contract');
    const creator = request.nextUrl.searchParams.get('creator');
    if (!contract || !creator) {
      return NextResponse.json({ error: 'Missing params' }, { status: 400 });
    }

    // Buscar saldos NFT (balance=1) para o contrato
    const res = await fetch(
      `https://api.tzkt.io/v1/tokens/balances?contract=${contract}&balance=1`
    );
    if (!res.ok) throw new Error(`TzKT responded ${res.status}`);
    const data = await res.json();

    // Filtrar apenas itens em que metadata.creators inclui o creator
    const tokens = data
      .filter((item: any) => item.token.metadata?.creators?.includes(creator))
      .map((item: any) => ({
        contractAddress: contract,
        tokenId: item.token.tokenId,
        name: item.token.metadata?.name || null,
        symbol: item.token.metadata?.symbol || null,
        thumbnailUri: item.token.metadata?.thumbnailUri || null,
        balance: item.balance
      }));

    return NextResponse.json(tokens);
  } catch (err: any) {
    console.error('Error fetching created tokens:', err);
    return NextResponse.json({ error: err.message || 'Failed' }, { status: 500 });
  }
} 