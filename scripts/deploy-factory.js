/**
 * Deploy Burn-to-Redeem Factory to Shadownet (or another Tezos network).
 *
 * Uses raw RPC forging to ensure compatibility with newer protocols (e.g. 024).
 *
 * Prerequisites:
 *   1. Contract compiled: run "compile" via WSL (see contracts/run_tests.ps1) so that
 *      contracts/output/factory_deploy/step_001_cont_0_contract.json and
 *      step_001_cont_0_storage.json exist.
 *   2. Get test tez from https://faucet.shadownet.teztnets.com/
 *   3. Set DEPLOYER_PRIVATE_KEY (edsk... or unencrypted secret key) in .env
 *
 * Usage:
 *   node scripts/deploy-factory.js
 *
 * Env vars (.env or shell):
 *   TEZOS_RPC_URL        — default: https://rpc.shadownet.teztnets.com
 *   DEPLOYER_PRIVATE_KEY  — required
 */

const fs = require('fs');
const path = require('path');
const { InMemorySigner } = require('@taquito/signer');

// ---------------------------------------------------------------------------
// .env loader
// ---------------------------------------------------------------------------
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

function explorerBaseUrl(rpcUrl) {
  if (!rpcUrl) return 'https://shadownet.tzkt.io';
  if (String(rpcUrl).includes('shadownet')) return 'https://shadownet.tzkt.io';
  return 'https://tzkt.io';
}

const CONTRACTS_DIR = path.join(__dirname, '..', 'contracts', 'output', 'factory_deploy');
const CONTRACT_JSON = path.join(CONTRACTS_DIR, 'step_001_cont_0_contract.json');
const STORAGE_JSON = path.join(CONTRACTS_DIR, 'step_001_cont_0_storage.json');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
async function rpcFetch(urlPath, body) {
  const url = RPC_URL.replace(/\/+$/, '') + urlPath;
  const opts = body
    ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
    : {};
  const res = await fetch(url, opts);
  const text = await res.text();
  if (!res.ok) throw new Error(`RPC ${res.status}: ${text.substring(0, 600)}`);
  return JSON.parse(text);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  if (!PRIVATE_KEY) {
    console.error('Missing DEPLOYER_PRIVATE_KEY. Set it in .env or as env var.');
    process.exit(1);
  }

  if (!fs.existsSync(CONTRACT_JSON) || !fs.existsSync(STORAGE_JSON)) {
    console.error('Compiled contract JSON not found. Run compile first (contracts/run_tests.ps1).');
    process.exit(1);
  }

  const code = JSON.parse(fs.readFileSync(CONTRACT_JSON, 'utf8'));
  const init = JSON.parse(fs.readFileSync(STORAGE_JSON, 'utf8'));

  const signer = await InMemorySigner.fromSecretKey(PRIVATE_KEY);
  const pkh = await signer.publicKeyHash();
  const pk = await signer.publicKey();

  console.log('RPC:', RPC_URL);
  console.log('Deployer:', pkh);

  // Current chain state
  const head = await rpcFetch('/chains/main/blocks/head/header');
  const branch = head.hash;
  const counter = await rpcFetch('/chains/main/blocks/head/context/contracts/' + pkh + '/counter');
  let nextCounter = parseInt(counter) + 1;

  // Check if public key is revealed
  let managerKey;
  try {
    managerKey = await rpcFetch('/chains/main/blocks/head/context/contracts/' + pkh + '/manager_key');
  } catch {
    managerKey = null;
  }

  const balance = await rpcFetch('/chains/main/blocks/head/context/contracts/' + pkh + '/balance');
  console.log('Balance:', parseInt(balance) / 1_000_000, 'tez');

  // Build operation contents
  const contents = [];

  if (!managerKey) {
    console.log('Public key not yet revealed — adding reveal operation.');
    contents.push({
      kind: 'reveal',
      source: pkh,
      fee: '1500',
      counter: String(nextCounter++),
      gas_limit: '1100',
      storage_limit: '0',
      public_key: pk,
    });
  }

  contents.push({
    kind: 'origination',
    source: pkh,
    fee: '5000000',
    counter: String(nextCounter++),
    gas_limit: '500000',
    storage_limit: '50000',
    balance: '0',
    script: { code, storage: init },
  });

  const opObj = { branch, contents };

  // Forge via RPC (ensures protocol compatibility)
  console.log('Forging operation via RPC...');
  const forgedHex = await rpcFetch('/chains/main/blocks/head/helpers/forge/operations', opObj);

  // Sign
  const signed = await signer.sign(forgedHex, new Uint8Array([3]));

  // Inject
  console.log('Injecting...');
  const opHash = await rpcFetch('/injection/operation', signed.sbytes);
  console.log('Operation hash:', opHash);

  // Wait for confirmation
  console.log('Waiting for confirmation...');
  const MAX_WAIT = 120;
  const POLL_INTERVAL = 10;
  let contractAddress = null;

  for (let elapsed = 0; elapsed < MAX_WAIT; elapsed += POLL_INTERVAL) {
    await sleep(POLL_INTERVAL * 1000);
    for (let offset = 0; offset <= 5; offset++) {
      try {
        const ops = await rpcFetch('/chains/main/blocks/head~' + offset + '/operations/3');
        for (const group of ops) {
          if (group.hash === opHash) {
            for (const content of group.contents) {
              const result = content.metadata?.operation_result;
              if (content.kind === 'origination' && result) {
                if (result.status === 'applied' && result.originated_contracts?.length) {
                  contractAddress = result.originated_contracts[0];
                } else if (result.errors) {
                  console.error('Origination failed on-chain:', JSON.stringify(result.errors, null, 2));
                  process.exit(1);
                }
              }
            }
            if (contractAddress) break;
          }
        }
        if (contractAddress) break;
      } catch {
        // block might not exist yet
      }
    }
    if (contractAddress) break;
    process.stdout.write('.');
  }

  const explorer = explorerBaseUrl(RPC_URL);
  if (!contractAddress) {
    console.log('\nTimed out waiting for confirmation. Check explorer:');
    console.log('  ' + explorer + '/' + opHash);
    process.exit(1);
  }

  console.log('\n');
  console.log('Origination confirmed!');
  console.log('Factory address:', contractAddress);
  console.log('Explorer:', explorer + '/' + contractAddress);
  console.log('');
  console.log('Add to your .env / app config:');
  console.log('  NEXT_PUBLIC_FACTORY_ADDRESS=' + contractAddress);
  console.log('  NEXT_PUBLIC_TEZOS_RPC_URL=' + RPC_URL);
}

main().catch((err) => {
  console.error('FATAL:', err.message);
  process.exit(1);
});
