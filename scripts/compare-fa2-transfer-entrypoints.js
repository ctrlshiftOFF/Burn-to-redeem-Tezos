/**
 * Compare Michelson entrypoint types for `%transfer` between two contracts via RPC.
 *
 * Use this against Shadownet/Mainnet to see if an Objkt FA2-style token exposes the
 * same `%transfer` parameter tree as the Factory expects when it emits TRANSFER
 * operations (otherwise INVALID_FA2_CONTRACT).
 *
 * Prerequisites:
 *   Node 18+ (global fetch)
 *
 * Usage:
 *   node scripts/compare-fa2-transfer-entrypoints.js
 *
 * Env (or CLI overrides below):
 *   TEZOS_RPC_URL          — default Shadownet RPC
 *   FACTORY_ADDRESS        — deployed Factory KT1 (compiled separately)
 *   OBJKT_FA2_ADDRESS      — Objkt token / any FA2 KT1 to compare
 *
 * Optional:
 *   FACTORY_ENTRYPOINT     — default "transfer" on FACTORY is wrong; script reads
 *                            Factory's expected FA2 transfer shape from the reward
 *                            flow by comparing TOKEN contracts only. FACTORY_ADDRESS
 *                            is optional if you only pass two FA2 tokens.
 *
 * This script compares OBJKT_FA2_ADDRESS vs FA2_REFERENCE_ADDRESS (defaults to
 * internal test FA2 deploy KT1 if set). Set FA2_REFERENCE_ADDRESS to your
 * contracts/output FA2 once deployed, or omit FACTORY_ADDRESS and compare two tokens.
 */

const fs = require('fs');
const path = require('path');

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

const RPC_URL =
  process.env.TEZOS_RPC_URL || 'https://rpc.shadownet.teztnets.com';

function parseArgs(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const val = argv[i + 1];
      if (val && !val.startsWith('--')) {
        out[key.replace(/-/g, '_')] = val;
        i++;
      } else {
        out[key.replace(/-/g, '_')] = true;
      }
    }
  }
  return out;
}

/** @param {string} address */
async function getTransferEntrypointScript(address) {
  const chainId = 'main';
  const block = 'head';
  const url = `${RPC_URL.replace(/\/+$/, '')}/chains/${chainId}/blocks/${block}/context/contracts/${address}/entrypoints/transfer`;
  const res = await fetch(url);
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`HTTP ${res.status} for ${url}: ${t.slice(0, 400)}`);
  }
  return res.json();
}

async function main() {
  const args = parseArgs(process.argv);
  const tokenA =
    args.token_a ||
    process.env.FA2_REFERENCE_ADDRESS ||
    process.env.FA2_CONTRACT_ADDRESS;
  const tokenB =
    args.token_b ||
    process.env.OBJKT_FA2_ADDRESS ||
    process.env.OBJKT_TOKEN_KT1;

  if (!tokenA || !tokenB) {
    console.error(`
Usage:
  TEZOS_RPC_URL=<rpc> FA2_REFERENCE_ADDRESS=<KT1> OBJKT_FA2_ADDRESS=<KT1> \\
    node scripts/compare-fa2-transfer-entrypoints.js

Or:
  node scripts/compare-fa2-transfer-entrypoints.js --token-a KT1... --token-b KT1...

FA2_REFERENCE_ADDRESS: Factory-compatible FA2 (e.g. FA2TestToken deploy).
OBJKT_FA2_ADDRESS: Objkt collection token to validate.
`);
    process.exit(1);
  }

  console.log('RPC:', RPC_URL);
  console.log('Token A (reference):', tokenA);
  console.log('Token B (candidate): ', tokenB);
  console.log('');

  const [ea, eb] = await Promise.all([
    getTransferEntrypointScript(tokenA),
    getTransferEntrypointScript(tokenB),
  ]);

  const ja = JSON.stringify(ea, null, 2);
  const jb = JSON.stringify(eb, null, 2);
  const match = ja === jb;

  console.log('--- transfer entrypoint script (A) ---');
  console.log(ja);
  console.log('--- transfer entrypoint script (B) ---');
  console.log(jb);
  console.log('');
  console.log(
    match
      ? 'RESULT: Identical JSON — structural match for this RPC representation.'
      : 'RESULT: DIFFER — Factory may reject CONTRACT unless types unify at Michelson level.',
  );

  process.exit(match ? 0 : 2);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
