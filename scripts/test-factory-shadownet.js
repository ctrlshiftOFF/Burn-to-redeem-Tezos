/**
 * End-to-end test of the Burn-to-Redeem Factory on Shadownet.
 *
 * Flow: deploy FA2 token (if needed) → mint → create_campaign → deposit_reward
 *       → burn → redeem. Uses the same key as deployer (creator = user).
 *
 * Prerequisites:
 *   1. Factory already deployed (NEXT_PUBLIC_FACTORY_ADDRESS or FACTORY_ADDRESS in .env).
 *   2. FA2 token compiled: in WSL, run
 *        cd contracts && SMARTPY_OUTPUT_DIR=./output python deploy/deploy_fa2.py
 *      so that contracts/output/fa2_deploy/step_001_cont_0_contract.json and
 *      step_001_cont_0_storage.json exist.
 *   3. .env has TEZOS_RPC_URL and DEPLOYER_PRIVATE_KEY (key with tez).
 *
 * Usage:
 *   node scripts/test-factory-shadownet.js
 *
 * Optional env:
 *   FA2_TOKEN_ADDRESS — if set, skip FA2 origination and use this token (must have mint, transfer, update_operators).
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
const FACTORY_ADDRESS =
  process.env.FACTORY_ADDRESS || process.env.NEXT_PUBLIC_FACTORY_ADDRESS;
const FA2_TOKEN_ADDRESS = process.env.FA2_TOKEN_ADDRESS;

const FA2_DEPLOY_DIR = path.join(__dirname, '..', 'contracts', 'output', 'fa2_deploy');
const PLACEHOLDER_ADMIN = 'tz1burnburnburnburnburnburnburjAYjjX';

// ---------------------------------------------------------------------------
// RPC helpers (for origination, same as deploy-factory)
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

async function originateContract(signer, code, init, label = 'Contract') {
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
  console.log(label, 'origination injected:', opHash);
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
  if (!FACTORY_ADDRESS) {
    console.error('Missing FACTORY_ADDRESS or NEXT_PUBLIC_FACTORY_ADDRESS in .env');
    process.exit(1);
  }

  const signer = await InMemorySigner.fromSecretKey(PRIVATE_KEY);
  const tezos = new TezosToolkit(RPC_URL);
  tezos.setSignerProvider(signer);
  const pkh = await signer.publicKeyHash();

  let fa2Address = FA2_TOKEN_ADDRESS;

  if (!fa2Address) {
    const contractPath = path.join(FA2_DEPLOY_DIR, 'step_001_cont_0_contract.json');
    const storagePath = path.join(FA2_DEPLOY_DIR, 'step_001_cont_0_storage.json');
    if (!fs.existsSync(contractPath) || !fs.existsSync(storagePath)) {
      console.error('FA2 token not compiled. Run in WSL:');
      console.error('  cd contracts && SMARTPY_OUTPUT_DIR=./output python deploy/deploy_fa2.py');
      console.error('Then run this script again. Or set FA2_TOKEN_ADDRESS to an existing FA2 contract.');
      process.exit(1);
    }
    const code = JSON.parse(fs.readFileSync(contractPath, 'utf8'));
    let initRaw = fs.readFileSync(storagePath, 'utf8');
    initRaw = initRaw.replace(new RegExp(PLACEHOLDER_ADMIN, 'g'), pkh);
    const init = JSON.parse(initRaw);
    console.log('Originating FA2 test token...');
    fa2Address = await originateContract(signer, code, init, 'FA2');
    console.log('FA2 token address:', fa2Address);
  } else {
    console.log('Using existing FA2 token:', fa2Address);
  }

  const factory = await tezos.contract.at(FACTORY_ADDRESS);
  const fa2 = await tezos.contract.at(fa2Address);

  // Mint token 0 and 1 to deployer (we use token 0 for burn, token 1 for reward)
  // FA2 mint: pair (nat %amount) (address %to_). Use raw Michelson (avoids encoding issues).
  console.log('Minting token 0 and 1...');
  const mintParam = (amount, to) => ({ prim: 'Pair', args: [{ int: String(amount) }, { string: to }] });
  let op = await tezos.contract.transfer({ to: fa2Address, amount: 0, parameter: { entrypoint: 'mint', value: mintParam(1, pkh) } });
  await op.confirmation();
  op = await tezos.contract.transfer({ to: fa2Address, amount: 0, parameter: { entrypoint: 'mint', value: mintParam(1, pkh) } });
  await op.confirmation();

  // Creator approves factory for reward token (token_id 1)
  op = await fa2.methodsObject
    .update_operators([
      { add_operator: { owner: pkh, operator: FACTORY_ADDRESS, token_id: 1 } },
    ])
    .send();
  await op.confirmation();

  // create_campaign: burn_token_ids [] = all accepted; we'll burn token 0
  console.log('Creating campaign...');
  op = await factory.methodsObject
    .create_campaign({
      burn_token_contract: fa2Address,
      burn_token_ids: [],
      burn_amount: 1,
      reward_token_contract: fa2Address,
      reward_token_id: 1,
      reward_amount: 1,
      start_time: null,
      end_time: null,
      total_max: 0,
      per_address_max: 0,
    })
    .send({ amount: 0, mutez: true });
  await op.confirmation();

  // deposit_reward: activate campaign with 1 reward token
  console.log('Depositing reward...');
  op = await factory.methodsObject.deposit_reward(1).send();
  await op.confirmation();

  // Approve factory for burn token (token_id 0)
  op = await fa2.methodsObject
    .update_operators([
      { add_operator: { owner: pkh, operator: FACTORY_ADDRESS, token_id: 0 } },
    ])
    .send();
  await op.confirmation();

  // burn: campaign_id 0, token_id 0
  console.log('Burning token (campaign 0, token 0)...');
  op = await factory.methodsObject.burn({ campaign_id: 0, token_id: 0 }).send();
  await op.confirmation();

  // redeem (single call; quantity batching is on-chain)
  console.log('Redeeming...');
  op = await factory.methodsObject
    .redeem({ campaign_id: 0, quantity: 1 })
    .send();
  await op.confirmation();

  console.log('');
  console.log('E2E test passed: create_campaign → deposit_reward → burn → redeem.');
  console.log('Factory:', FACTORY_ADDRESS);
  console.log('FA2 token:', fa2Address);
}

main().catch((err) => {
  console.error('Test failed:', err.message);
  if (err.message?.includes('invalid_signature') || err.message?.includes('gas_limit')) {
    console.error('Tip: Taquito may have protocol 024 issues; see docs/setup/deploy-shadownet.md');
  }
  process.exit(1);
});
