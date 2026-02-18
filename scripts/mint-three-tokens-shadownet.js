/**
 * Mint 3 new tokens with 10 editions each on an existing FA2 contract (e.g. Shadownet).
 *
 * Each mint() call creates the next token_id and mints the given amount to the recipient.
 * So 3 calls with amount 10 = 3 token IDs, each with 10 editions to your address.
 *
 * Prerequisites:
 *   - FA2 contract with mint entrypoint (e.g. fa2_test_token).
 *   - .env: TEZOS_RPC_URL, DEPLOYER_PRIVATE_KEY.
 *   - Your key must be the contract admin (only admin can mint).
 *
 * Usage:
 *   node scripts/mint-three-tokens-shadownet.js [FA2_CONTRACT_ADDRESS]
 *   # Default contract: KT1MFatz5QLKGsSVV3LHLiFRAkAjjt6FgpqU
 *   node scripts/mint-three-tokens-shadownet.js
 */

const path = require('path')
const { InMemorySigner } = require('@taquito/signer')
const { TezosToolkit } = require('@taquito/taquito')

const DEFAULT_FA2 = 'KT1MFatz5QLKGsSVV3LHLiFRAkAjjt6FgpqU'

const envPath = path.join(__dirname, '..', '.env')
if (require('fs').existsSync(envPath)) {
  require('fs')
    .readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .forEach((line) => {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) return
      const eq = trimmed.indexOf('=')
      if (eq <= 0) return
      const key = trimmed.slice(0, eq).trim()
      let value = trimmed.slice(eq + 1).trim()
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1)
      }
      if (!process.env[key]) process.env[key] = value
    })
}

const RPC_URL = process.env.TEZOS_RPC_URL || 'https://rpc.shadownet.teztnets.com'
const PRIVATE_KEY = process.env.DEPLOYER_PRIVATE_KEY
const FA2_ADDRESS = process.argv[2] || process.env.FA2_CONTRACT_ADDRESS || DEFAULT_FA2

function mintParam(amount, to) {
  return { prim: 'Pair', args: [{ int: String(amount) }, { string: to }] }
}

async function main() {
  if (!PRIVATE_KEY) {
    console.error('Missing DEPLOYER_PRIVATE_KEY in .env')
    process.exit(1)
  }
  if (!FA2_ADDRESS || !FA2_ADDRESS.startsWith('KT1')) {
    console.error('Usage: node scripts/mint-three-tokens-shadownet.js [FA2_CONTRACT_ADDRESS]')
    process.exit(1)
  }

  const signer = await InMemorySigner.fromSecretKey(PRIVATE_KEY)
  const pkh = await signer.publicKeyHash()
  const tezos = new TezosToolkit(RPC_URL)
  tezos.setSignerProvider(signer)

  const editionsPerToken = 10
  const numTokens = 3

  console.log('FA2 contract:', FA2_ADDRESS)
  console.log('Recipient (admin):', pkh)
  console.log('Minting', numTokens, 'tokens with', editionsPerToken, 'editions each...')

  const batch = tezos.contract.batch()
  for (let i = 0; i < numTokens; i++) {
    batch.withTransfer({
      to: FA2_ADDRESS,
      amount: 0,
      parameter: { entrypoint: 'mint', value: mintParam(editionsPerToken, pkh) },
    })
  }

  const op = await batch.send()
  console.log('Operation hash:', op.hash)
  await op.confirmation(1)
  console.log('Done. Minted', numTokens, 'tokens with', editionsPerToken, 'editions each to', pkh)
  console.log('Explorer:', `https://shadownet.tzkt.io/${FA2_ADDRESS}`)
}

main().catch((err) => {
  console.error('FATAL:', err.message)
  process.exit(1)
})
