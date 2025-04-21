import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  request: NextRequest,
  { params }: { params: { address: string } }
) {
  const { address } = params;
  try {
    // Definir base do TzKT via env ou usar mainnet
    const tzktBase = process.env.TZKT_API_URL || 'https://api.tzkt.io';
    // Buscar todos os tokens com balance > 0 para este address
    const res = await fetch(
      `${tzktBase}/v1/tokens/balances?account=${address}&balance.ne=0`
    );
    if (!res.ok) throw new Error(`TzKT responded with ${res.status}`);
    const data = await res.json();
    // Retornar todos os tokens, filtragem de NFTs fica no cliente
    const tokens = data.map((item: any) => ({
      contractAddress: item.token.contract.address,
      tokenId: item.token.tokenId,
      symbol: item.token.metadata?.symbol || null,
      name: item.token.metadata?.name || null,
      // Fallback para diferentes campos de URI
      thumbnailUri: item.token.metadata?.thumbnailUri
        || item.token.metadata?.artifactUri
        || item.token.metadata?.displayUri
        || null,
      balance: item.balance,
      creators: item.token.metadata?.creators || []
    }));
    return NextResponse.json(tokens);
  } catch (error) {
    console.error('Error fetching tokens:', error);
    return NextResponse.json(
      { error: 'Failed to fetch tokens for wallet' },
      { status: 500 }
    );
  }
} 