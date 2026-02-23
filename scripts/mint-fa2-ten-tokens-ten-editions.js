/**
 * Mint 10 tokens with 10 editions each on an existing FA2 contract.
 *
 * Prerequisites:
 *   - FA2 contract deployed (e.g. from deploy-fa2-shadownet.js)
 *   - .env: TEZOS_RPC_URL, DEPLOYER_PRIVATE_KEY, FA2_CONTRACT_ADDRESS
 *
 * Usage:
 *   node scripts/mint-fa2-ten-tokens-ten-editions.js [KT1...]
 *   # or set FA2_CONTRACT_ADDRESS in .env
 */

const fs = require('fs');
const path = require('path');
const { InMemorySigner } = require('@taquito/signer');
const { TezosToolkit } = require('@taquito/taquito');

const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8')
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

const mintParam = (amount, to) => ({ prim: 'Pair', args: [{ int: String(amount) }, { string: to }] });

async function main() {
  if (!PRIVATE_KEY) {
    console.error('Missing DEPLOYER_PRIVATE_KEY in .env');
    process.exit(1);
  }
  if (!FA2_ADDRESS || !FA2_ADDRESS.startsWith('KT1')) {
    console.error('Usage: node scripts/mint-fa2-ten-tokens-ten-editions.js <FA2_CONTRACT_ADDRESS>');
    console.error('Or set FA2_CONTRACT_ADDRESS in .env');
    process.exit(1);
  }

  const signer = await InMemorySigner.fromSecretKey(PRIVATE_KEY);
  const pkh = await signer.publicKeyHash();
  const tezos = new TezosToolkit(RPC_URL);
  tezos.setSignerProvider(signer);

  console.log('Minting 10 tokens with 10 editions each to', pkh);
  console.log('FA2:', FA2_ADDRESS);
  console.log('');

  for (let i = 0; i < 10; i++) {
    console.log(`Minting token ${i} (10 editions)...`);
    const op = await tezos.contract.transfer({
      to: FA2_ADDRESS,
      amount: 0,
      parameter: { entrypoint: 'mint', value: mintParam(10, pkh) },
    });
    await op.confirmation();
  }

  console.log('');
  console.log('Done. 10 tokens (token_id 0–9) with 10 editions each.');
  console.log('Explorer:', `https://shadownet.tzkt.io/${FA2_ADDRESS}`);
}

main().catch((err) => {
  console.error('FATAL:', err.message);
  process.exit(1);
});
