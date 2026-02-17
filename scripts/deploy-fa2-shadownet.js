/**
 * Deploy FA2 test token on Shadownet and mint 2 NFTs to the deployer.
 *
 * Use this to get a contract + 2 tokens on Shadownet for testing the create-campaign
 * wizard (burn collection + reward collection).
 *
 * Prerequisites:
 *   1. Compile the FA2 contract (in WSL or environment with SmartPy):
 *        cd contracts && SMARTPY_OUTPUT_DIR=./output python deploy/deploy_fa2.py
 *      This creates contracts/output/fa2_deploy/step_001_cont_0_contract.json and
 *      step_001_cont_0_storage.json.
 *   2. Get test tez from https://faucet.shadownet.teztnets.com/
 *   3. Set in .env: TEZOS_RPC_URL, DEPLOYER_PRIVATE_KEY
 *
 * Usage:
 *   node scripts/deploy-fa2-shadownet.js
 *
 * Output: FA2 contract address (KT1...). You can use it in the app as burn/reward
 * collection (with Shadownet RPC); you will see 2 tokens (id 0 and 1) in the wizard.
 */

const fs = require('fs');
const path = require('path');
const { InMemorySigner } = require('@taquito/signer');
const { TezosToolkit } = require('@taquito/taquito');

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

const FA2_DEPLOY_DIR = path.join(__dirname, '..', 'contracts', 'output', 'fa2_deploy');
const CONTRACT_JSON = path.join(FA2_DEPLOY_DIR, 'step_001_cont_0_contract.json');
const STORAGE_JSON = path.join(FA2_DEPLOY_DIR, 'step_001_cont_0_storage.json');
const PLACEHOLDER_ADMIN = 'tz1burnburnburnburnburnburnburjAYjjX';

// ---------------------------------------------------------------------------
// RPC helpers (origination)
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

async function originateFA2(signer, code, init) {
  const pkh = await signer.publicKeyHash();
  const pk = await signer.publicKey();
  const head = await rpcFetch('/chains/main/blocks/head/header');
  const branch = head.hash;
  const counter = await rpcFetch('/chains/main/blocks/head/context/contracts/' + pkh + '/counter');
  let nextCounter = parseInt(counter) + 1;
  let managerKey;
  try {
    managerKey = await rpcFetch('/chains/main/blocks/head/context/contracts/' + pkh + '/manager_key');
  } catch {
    managerKey = null;
  }
  const contents = [];
  if (!managerKey) {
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
    fee: '2000000',
    counter: String(nextCounter++),
    gas_limit: '500000',
    storage_limit: '50000',
    balance: '0',
    script: { code, storage: init },
  });
  const forgedHex = await rpcFetch('/chains/main/blocks/head/helpers/forge/operations', {
    branch,
    contents,
  });
  const signed = await signer.sign(forgedHex, new Uint8Array([3]));
  const opHash = await rpcFetch('/injection/operation', signed.sbytes);
  console.log('FA2 origination injected:', opHash);
  for (let i = 0; i < 24; i++) {
    await sleep(5000);
    for (let offset = 0; offset <= 3; offset++) {
      try {
        const ops = await rpcFetch('/chains/main/blocks/head~' + offset + '/operations/3');
        for (const group of ops) {
          if (group.hash === opHash) {
            for (const c of group.contents) {
              const res = c.metadata?.operation_result;
              if (c.kind === 'origination' && res?.status === 'applied' && res.originated_contracts?.length) {
                return res.originated_contracts[0];
              }
            }
          }
        }
      } catch (_) {}
    }
  }
  throw new Error('Origination timeout. Check explorer for ' + opHash);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  if (!PRIVATE_KEY) {
    console.error('Missing DEPLOYER_PRIVATE_KEY in .env');
    process.exit(1);
  }

  if (!fs.existsSync(CONTRACT_JSON) || !fs.existsSync(STORAGE_JSON)) {
    console.error('FA2 contract not compiled. Run first (e.g. in WSL):');
    console.error('  cd contracts && SMARTPY_OUTPUT_DIR=./output python deploy/deploy_fa2.py');
    console.error('This creates contracts/output/fa2_deploy/step_001_cont_0_contract.json and step_001_cont_0_storage.json');
    process.exit(1);
  }

  const signer = await InMemorySigner.fromSecretKey(PRIVATE_KEY);
  const pkh = await signer.publicKeyHash();
  const code = JSON.parse(fs.readFileSync(CONTRACT_JSON, 'utf8'));
  let initRaw = fs.readFileSync(STORAGE_JSON, 'utf8');
  initRaw = initRaw.replace(new RegExp(PLACEHOLDER_ADMIN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), pkh);
  const init = JSON.parse(initRaw);

  console.log('RPC:', RPC_URL);
  console.log('Deployer:', pkh);
  const balance = await rpcFetch('/chains/main/blocks/head/context/contracts/' + pkh + '/balance');
  console.log('Balance:', parseInt(balance) / 1_000_000, 'tez');
  console.log('');

  console.log('Originating FA2 test token...');
  const fa2Address = await originateFA2(signer, code, init);
  console.log('FA2 token address:', fa2Address);
  console.log('');

  const tezos = new TezosToolkit(RPC_URL);
  tezos.setSignerProvider(signer);

  const mintParam = (amount, to) => ({ prim: 'Pair', args: [{ int: String(amount) }, { string: to }] });
  console.log('Minting NFT 1 (token_id 0)...');
  let op = await tezos.contract.transfer({
    to: fa2Address,
    amount: 0,
    parameter: { entrypoint: 'mint', value: mintParam(1, pkh) },
  });
  await op.confirmation();
  console.log('Minting NFT 2 (token_id 1)...');
  op = await tezos.contract.transfer({
    to: fa2Address,
    amount: 0,
    parameter: { entrypoint: 'mint', value: mintParam(1, pkh) },
  });
  await op.confirmation();

  console.log('');
  console.log('Done. FA2 contract on Shadownet with 2 NFTs (token_id 0 and 1) minted to', pkh);
  console.log('');
  console.log('FA2 contract:', fa2Address);
  console.log('Explorer: https://shadownet.tzkt.io/' + fa2Address);
  console.log('');
  console.log('Next: set NEXT_PUBLIC_TEZOS_RPC_URL to Shadownet in .env and open the create-campaign wizard.');
  console.log('You should see this collection (and the 2 tokens) when connected with the same wallet.');
}

main().catch((err) => {
  console.error('FATAL:', err.message);
  process.exit(1);
});
