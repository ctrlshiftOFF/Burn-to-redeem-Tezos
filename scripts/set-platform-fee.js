/**
 * Set the Factory platform fee via the set_platform_fee entrypoint (admin only).
 *
 * Use this to test fee collection without redeploying: set fee to 5 tez, then
 * create a campaign from the app and confirm 5 tez is charged.
 *
 * Prerequisites:
 *   - Factory already deployed (NEXT_PUBLIC_FACTORY_ADDRESS in .env).
 *   - The signer (DEPLOYER_PRIVATE_KEY) must be the current platform_wallet
 *     (admin) of the Factory. If the Factory was deployed with the default
 *     storage, platform_wallet is the burn address and this call will fail;
 *     in that case redeploy with deploy.py changed so PLATFORM_WALLET is your
 *     address, or use a Factory that was deployed with admin = your wallet.
 *
 * Usage:
 *   node scripts/set-platform-fee.js [mutez]
 *   # default: 5 tez = 5000000 mutez
 *   node scripts/set-platform-fee.js
 *   node scripts/set-platform-fee.js 5000000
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
const FACTORY_ADDRESS =
  process.env.FACTORY_ADDRESS || process.env.NEXT_PUBLIC_FACTORY_ADDRESS;

const FEE_MUTEZ_DEFAULT = 5_000_000; // 5 tez

async function main() {
  const feeMutez = process.argv[2] ? parseInt(process.argv[2], 10) : FEE_MUTEZ_DEFAULT;
  if (!Number.isFinite(feeMutez) || feeMutez < 0) {
    console.error('Usage: node scripts/set-platform-fee.js [mutez]');
    console.error('Example: node scripts/set-platform-fee.js 5000000  (5 tez)');
    process.exit(1);
  }

  if (!PRIVATE_KEY) {
    console.error('Missing DEPLOYER_PRIVATE_KEY in .env');
    process.exit(1);
  }
  if (!FACTORY_ADDRESS || !FACTORY_ADDRESS.startsWith('KT1')) {
    console.error('Missing FACTORY_ADDRESS or NEXT_PUBLIC_FACTORY_ADDRESS in .env');
    process.exit(1);
  }

  const tezos = new TezosToolkit(RPC_URL);
  const signer = await InMemorySigner.fromSecretKey(PRIVATE_KEY);
  tezos.setSignerProvider(signer);
  const pkh = await signer.publicKeyHash();

  console.log('RPC:', RPC_URL);
  console.log('Caller (must be Factory admin):', pkh);
  console.log('Factory:', FACTORY_ADDRESS);
  console.log('New platform fee:', feeMutez, 'mutez', `(${feeMutez / 1_000_000} tez)`);
  console.log('');

  const contract = await tezos.contract.at(FACTORY_ADDRESS);
  const op = await contract.methodsObject.set_platform_fee(feeMutez).send();
  console.log('Operation hash:', op.hash);
  await op.confirmation(1);
  console.log('Confirmed. Platform fee is now', feeMutez, 'mutez.');
  console.log('');
  console.log('Next: create a campaign from the app; it should charge', feeMutez / 1_000_000, 'tez.');
}

main().catch((err) => {
  console.error('FATAL:', err.message);
  if (err.message && (err.message.includes('NOT_PLATFORM_WALLET') || err.message.includes('platform_wallet'))) {
    console.error('');
    console.error('Only the current platform_wallet can call set_platform_fee.');
    console.error('Your Factory was likely deployed with platform_wallet = burn address.');
    console.error('Redeploy the Factory with deploy.py changed so PLATFORM_WALLET = your address.');
  }
  process.exit(1);
});
