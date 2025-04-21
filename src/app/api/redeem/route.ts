import { NextRequest, NextResponse } from 'next/server';
import { TezosToolkit } from '@taquito/taquito';
import { InMemorySigner } from '@taquito/signer';

// Inicializar TezosToolkit com RPC pública (pode usar variável de ambiente também)
const tezos = new TezosToolkit(process.env.TEZOS_RPC_URL || 'https://mainnet.smartpy.io');

// Configurar assinante com chave privada do criador
if (process.env.CREATOR_PRIVATE_KEY) {
  tezos.setProvider({
    signer: new InMemorySigner(process.env.CREATOR_PRIVATE_KEY),
  });
} else {
  console.error('Missing CREATOR_PRIVATE_KEY env var');
}

export async function POST(request: NextRequest) {
  try {
    const { redeemContract, userAddress, tokenId } = await request.json();
    if (!redeemContract || !userAddress || tokenId === undefined) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    // Contrato FA2 de resgate
    const contract = await tezos.contract.at(redeemContract);

    // Construir operação de transferência (do criador para o usuário)
    const op = await contract.methods.transfer([
      {
        from_: process.env.CREATOR_ADDRESS,
        txs: [
          {
            to_: userAddress,
            token_id: Number(tokenId),
            amount: 1,
          },
        ],
      },
    ]).send();

    // Aguarda confirmação mínima
    await op.confirmation();

    return NextResponse.json({ success: true, opHash: op.hash });
  } catch (error: any) {
    console.error('Redeem error:', error);
    return NextResponse.json({ error: error.message || 'Redeem failed' }, { status: 500 });
  }
} 