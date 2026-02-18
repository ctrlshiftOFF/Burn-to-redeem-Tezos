# Environment variables

Single reference for frontend and backend environment variables.

## Frontend (Shadownet / Factory)

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_FACTORY_ADDRESS` | Factory contract address (KT1...) deployed on the testnet. See [Deploy on Shadownet](../guides/deploy-shadownet.md). |
| `NEXT_PUBLIC_TEZOS_RPC_URL` | Network RPC (e.g. `https://rpc.shadownet.teztnets.com`). Used by Taquito/Beacon in the browser. |

For **front + simulation only**, these are optional. For on-chain factory usage, both should be set.

## Backend (redeem API and scripts)

| Variable | Description |
|----------|-------------|
| `CREATOR_PRIVATE_KEY` | Signer (InMemorySigner) for the redeem API. Required for `/api/redeem` to sign. |
| `CREATOR_ADDRESS` | “From” address in redeem transfers. |
| `TEZOS_RPC_URL` | (Optional) Tezos RPC; default used for redeem and scripts. |

## Deploy and test scripts

| Variable | Description |
|----------|-------------|
| `DEPLOYER_PRIVATE_KEY` | Secret key (edsk...) for the account that originates the factory and pays fees. Used by `npm run deploy:factory` and by the e2e test script. |
| `FACTORY_ADDRESS` or `NEXT_PUBLIC_FACTORY_ADDRESS` | Factory address (KT1...). Required for `npm run test:factory`. |
| `FA2_TOKEN_ADDRESS` | (Optional) If set, the test script uses this FA2 contract instead of originating a test token. |

See [Setup](../guides/setup.md) and [Deploy on Shadownet](../guides/deploy-shadownet.md), [Test factory on Shadownet](../guides/test-factory-shadownet.md) for full context.

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
