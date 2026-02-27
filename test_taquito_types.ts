import { TezosToolkit } from '@taquito/taquito';

async function test() {
    const tezos = new TezosToolkit('https://rpc.tzkt.io/mainnet');
    const contract = await tezos.wallet.at('KT1...');
    const createOp = contract.methodsObject.create({});

    // Test native withContractCall param forwarding
    tezos.wallet.batch()
        .withContractCall(createOp.toTransferParams({ amount: 1000000, mutez: true }) as any);
}
