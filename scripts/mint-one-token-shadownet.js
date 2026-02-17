/**
 * Mint one more NFT (next token_id) on an existing FA2 contract on Shadownet.
 *
 * Use when you already have a FA2 from deploy-fa2-shadownet.js and want another
 * token (e.g. token_id 2) for testing. The contract has no token_metadata, so
 * the app will show a placeholder image for this token.
 *
 * Prerequisites:
 *   - FA2 contract with mint entrypoint (e.g. from deploy-fa2-shadownet.js).
 *   - .env: TEZOS_RPC_URL, DEPLOYER_PRIVATE_KEY, and FA2_CONTRACT_ADDRESS
 *     (or pass contract as first arg).
 *
 * Usage:
 *   node scripts/mint-one-token-shadownet.js [KT1...]
 *   # or set FA2_CONTRACT_ADDRESS in .env and run:
 *   node scripts/mint-one-token-shadownet.js
 */

const path = require('path');
const { InMemorySigner } = require('@taquito/signer');
const { TezosToolkit } = require('@taquito/taquito');

const envPath = path.join(__dirname, '..', '.env');
if (require('fs').existsSync(envPath)) {
  require('fs')
    .readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) return;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = value;
    });
}

const RPC_URL = process.env.TEZOS_RPC_URL || 'https://rpc.shadownet.teztnets.com';
const PRIVATE_KEY = process.env.DEPLOYER_PRIVATE_KEY;
const FA2_ADDRESS = process.argv[2] || process.env.FA2_CONTRACT_ADDRESS;

async function main() {
  if (!PRIVATE_KEY) {
    console.error('Missing DEPLOYER_PRIVATE_KEY in .env');
    process.exit(1);
  }
  if (!FA2_ADDRESS || !FA2_ADDRESS.startsWith('KT1')) {
    console.error('Usage: node scripts/mint-one-token-shadownet.js <FA2_CONTRACT_ADDRESS>');
    console.error('Or set FA2_CONTRACT_ADDRESS in .env');
    process.exit(1);
  }

  const signer = await InMemorySigner.fromSecretKey(PRIVATE_KEY);
  const pkh = await signer.publicKeyHash();
  const tezos = new TezosToolkit(RPC_URL);
  tezos.setSignerProvider(signer);

  const mintParam = { prim: 'Pair', args: [{ int: '1' }, { string: pkh }] };
  console.log('Minting 1 NFT to', pkh, 'on', FA2_ADDRESS);
  const op = await tezos.contract.transfer({
    to: FA2_ADDRESS,
    amount: 0,
    parameter: { entrypoint: 'mint', value: mintParam },
  });
  await op.confirmation();
  console.log('Done. New token minted. Check explorer:', `https://shadownet.tzkt.io/${FA2_ADDRESS}`);
}

main().catch((err) => {
  console.error('FATAL:', err.message);
  process.exit(1);
});
