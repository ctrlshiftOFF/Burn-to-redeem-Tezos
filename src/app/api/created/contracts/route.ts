import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const creator = url.searchParams.get('creator');
    if (!creator) {
      return NextResponse.json({ error: 'Missing creator param' }, { status: 400 });
    }

    // Definir base do TzKT: usar TZKT_API_URL se definida, senão ghostnet em dev ou mainnet em prod
    const tzktBase = process.env.TZKT_API_URL
      || (process.env.NODE_ENV === 'development'
        ? 'https://api.ghostnet.tzkt.io'
        : 'https://api.tzkt.io');

    // Buscar tokens cujos metadados listam você como criador
    const res = await fetch(
      `${tzktBase}/v1/tokens?metadata.creators=${creator}&limit=10000`
    );
    if (!res.ok) throw new Error(`TzKT responded ${res.status}`);
    const data = await res.json();

    // Extrair contratos únicos
    const contracts: string[] = Array.isArray(data)
      ? Array.from(new Set(data.map((item: any) => item.token.contract.address)))
      : [];

    return NextResponse.json(contracts);
  } catch (err: any) {
    console.error('Error fetching created contracts:', err);
    return NextResponse.json({ error: err.message || 'Failed' }, { status: 500 });
  }
} 