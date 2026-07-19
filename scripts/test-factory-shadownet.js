/**
 * End-to-end Factory flow test on Shadownet.
 *
 * Current contract flow:
 *   create_and_deposit -> burn_batch -> redeem
 *
 * Prerequisites:
 *   1. Factory already deployed (NEXT_PUBLIC_FACTORY_ADDRESS or FACTORY_ADDRESS in .env).
 *   2. .env has TEZOS_RPC_URL and DEPLOYER_PRIVATE_KEY.
 *   3. Optional: set FA2_TOKEN_ADDRESS to use an existing FA2 test contract.
 *      If not provided, this script originates FA2 from contracts/output/fa2_deploy.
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
const FACTORY_ADDRESS =
  process.env.FACTORY_ADDRESS || process.env.NEXT_PUBLIC_FACTORY_ADDRESS;
const FA2_TOKEN_ADDRESS = process.env.FA2_TOKEN_ADDRESS;

const FA2_DEPLOY_DIR = path.join(__dirname, '..', 'contracts', 'output', 'fa2_deploy');
const PLACEHOLDER_ADMIN = 'tz1burnburnburnburnburnburnburjAYjjX';
const BURN_TOKEN_ID = 0;
const REWARD_TOKEN_ID = 1;

function asNumber(val) {
  if (val == null) return 0;
  if (typeof val === 'number') return val;
  if (typeof val === 'bigint') return Number(val);
  if (typeof val.toNumber === 'function') return val.toNumber();
  return Number(val);
}

async function rpcFetch(urlPath, body) {
  const url = RPC_URL.replace(/\/+$/, '') + urlPath;
  const opts = body
    ? {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    : {};
  const res = await fetch(url, opts);
  const text = await res.text();
  if (!res.ok) throw new Error(`RPC ${res.status}: ${text.substring(0, 600)}`);
  return JSON.parse(text);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function originateContract(signer, code, init, label = 'Contract') {
  const pkh = await signer.publicKeyHash();
  const pk = await signer.publicKey();
  const head = await rpcFetch('/chains/main/blocks/head/header');
  const branch = head.hash;
  const counter = await rpcFetch(
    '/chains/main/blocks/head/context/contracts/' + pkh + '/counter',
  );
  let nextCounter = parseInt(counter, 10) + 1;
  let managerKey;
  try {
    managerKey = await rpcFetch(
      '/chains/main/blocks/head/context/contracts/' + pkh + '/manager_key',
    );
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
          if (group.hash !== opHash) continue;
          for (const content of group.contents) {
            const result = content.metadata?.operation_result;
            if (
              content.kind === 'origination' &&
              result?.status === 'applied' &&
              result.originated_contracts?.length
            ) {
              return result.originated_contracts[0];
            }
          }
        }
      } catch {
        // Ignore temporary block lookup failures.
      }
    }
  }

  throw new Error('Origination timeout. Check explorer for ' + opHash);
}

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
      console.error(
        '  cd contracts && SMARTPY_OUTPUT_DIR=./output python3 deploy/deploy_fa2.py',
      );
      console.error('Or set FA2_TOKEN_ADDRESS to an existing compatible FA2.');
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

  console.log('RPC:', RPC_URL);
  console.log('Signer:', pkh);
  console.log('Factory:', FACTORY_ADDRESS);

  // Mint token 0 and token 1 for the signer.
  console.log('Minting burn/reward test tokens...');
  const mintParam = (amount, to) => ({
    prim: 'Pair',
    args: [{ int: String(amount) }, { string: to }],
  });

  let op = await tezos.contract.transfer({
    to: fa2Address,
    amount: 0,
    parameter: { entrypoint: 'mint', value: mintParam(1, pkh) },
  });
  await op.confirmation(1);

  op = await tezos.contract.transfer({
    to: fa2Address,
    amount: 0,
    parameter: { entrypoint: 'mint', value: mintParam(1, pkh) },
  });
  await op.confirmation(1);

  // Approve factory for reward token transfers required by create_and_deposit.
  op = await fa2.methodsObject
    .update_operators([
      { add_operator: { owner: pkh, operator: FACTORY_ADDRESS, token_id: REWARD_TOKEN_ID } },
    ])
    .send();
  await op.confirmation(1);

  const storageBefore = await factory.storage();
  const campaignId = asNumber(storageBefore.next_campaign_id);
  const platformFeeMutez = asNumber(storageBefore.platform_fee);

  console.log('Creating campaign with create_and_deposit...');
  op = await factory.methodsObject
    .create_and_deposit({
      name: 'E2E Test Campaign',
      slug_base: 'e2e-test-campaign',
      burn_token_contract: fa2Address,
      burn_items: [[BURN_TOKEN_ID, 1]],
      credits_per_redeem: 1,
      reward_token_contract: fa2Address,
      reward_token_id: REWARD_TOKEN_ID,
      reward_amount: 1,
      reward_deposit: 1,
      start_time: null,
      end_time: null,
      total_max: 0,
      per_address_max: 0,
      redeem_fee: 0,
    })
    .send({ amount: platformFeeMutez, mutez: true });
  await op.confirmation(1);

  console.log(`Campaign created: #${campaignId} slug=e2e-test-campaign-id${campaignId} (platform fee: ${platformFeeMutez} mutez)`);

  // Approve factory for burn token transfer.
  op = await fa2.methodsObject
    .update_operators([
      { add_operator: { owner: pkh, operator: FACTORY_ADDRESS, token_id: BURN_TOKEN_ID } },
    ])
    .send();
  await op.confirmation(1);

  console.log('Burning one token through burn_batch...');
  op = await factory.methodsObject
    .burn_batch({
      campaign_id: campaignId,
      burn_items: [[BURN_TOKEN_ID, 1]],
    })
    .send();
  await op.confirmation(1);

  const storageAfterBurn = await factory.storage();
  const campaignAfterBurn = await storageAfterBurn.campaigns.get(campaignId);
  if (!campaignAfterBurn) {
    throw new Error(`Campaign ${campaignId} not found after burn`);
  }
  const redeemFeeMutez = asNumber(campaignAfterBurn.redeem_fee);

  console.log('Redeeming one reward...');
  op = await factory.methodsObject
    .redeem({ campaign_id: campaignId, quantity: 1 })
    .send({ amount: redeemFeeMutez, mutez: true });
  await op.confirmation(1);

  console.log('');
  console.log('E2E test passed: create_and_deposit -> burn_batch -> redeem.');
  console.log('Campaign ID:', campaignId);
  console.log('Factory:', FACTORY_ADDRESS);
  console.log('FA2 token:', fa2Address);
}

main().catch((err) => {
  console.error('Test failed:', err.message);
  if (err.message?.includes('invalid_signature') || err.message?.includes('gas_limit')) {
    console.error('Tip: use RPC forging deploy scripts for protocol compatibility.');
  }
  process.exit(1);
});
