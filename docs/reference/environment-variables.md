# Environment variables

Single reference for frontend and backend environment variables.

## Frontend (Shadownet / Factory)

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_FACTORY_ADDRESS` | Factory contract address (KT1...) deployed on the testnet. See [Deploy on Shadownet](../guides/deploy-shadownet.md). |
| `NEXT_PUBLIC_TEZOS_RPC_URL` | Network RPC. Examples: `https://rpc.shadownet.teztnets.com` (official) or `https://rpc.tzkt.io/shadownet` when Teztnets head is stale. Must match Temple custom RPC. See [deploy-shadownet.md](../guides/deploy-shadownet.md) §14. |
| `NEXT_PUBLIC_OBJKT_GRAPHQL_URL` | (Optional) Override Objkt GraphQL endpoint for testing/experiments. When omitted, endpoint is chosen from network RPC (mainnet vs Shadownet). |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | (Optional, **unused**) Was for Beacon WalletConnect. Mobile WC config was **removed** from `tezos-context.tsx`; keep env only if re-enabled later. |

For **front + simulation only**, these are optional. For on-chain factory usage, both should be set.

## Scripts / deploy (server-side keys)

| Variable | Description |
|----------|-------------|
| `TEZOS_RPC_URL` | (Optional) Tezos RPC used by Node deploy/test scripts. |
| `DEPLOYER_PRIVATE_KEY` | Secret key (edsk...) for the account that originates the factory and pays fees. |
| `FACTORY_ADDRESS` or `NEXT_PUBLIC_FACTORY_ADDRESS` | Factory address (KT1...) used by script-based tests/admin tasks. |
| `FA2_TOKEN_ADDRESS` | (Optional) If set, test script uses this FA2 contract instead of originating one. |
| `COMMUNITY_WALLET` | Wallet configured on deploy flows for community-claim destination after grace period. |

## Notes

- The legacy `/api/redeem` server route was removed; redeem happens on-chain via Factory entrypoints signed by the user wallet.
- Keep private keys in `.env` or `.env.local` only. Never expose keys in `NEXT_PUBLIC_*`.

## CSP `connect-src` allowlist (production)

`next.config.js` applies a production `Content-Security-Policy` with an explicit `connect-src` allowlist instead of broad `https: wss:`.

### Required endpoint groups

| Group | Why it is needed | Source |
|------|-------------------|--------|
| Tezos RPC origin | Wallet/client reads and on-chain interactions | `NEXT_PUBLIC_TEZOS_RPC_URL` (and `TEZOS_RPC_URL` for script-side parity) |
| Objkt GraphQL | Collection/token metadata queries | `NEXT_PUBLIC_OBJKT_GRAPHQL_URL` override or Objkt defaults |
| Beacon transport | Wallet pairing/session transport | `https://*.walletbeacon.io`, `wss://*.walletbeacon.io` |
| Beacon Matrix P2P nodes | Taquito 25.2 default relays; required for mobile (no extension PostMessage). The app does not pass `matrixNodes`. | `beacon-node-1..8.octez.io` for `EUROPE_WEST`; non-EU regions empty inside `@taquito/beacon-wallet`. `tezos-context.tsx` still drops a saved non-octez node. |
| WalletConnect transport | **Unused** — desktop + mobile connect verified via Beacon Matrix (`octez.io`), not WC | CSP entries may remain; not wired in `tezos-context.tsx` |

If you change RPC/provider domains, update environment variables so the correct origin is included in the CSP at build time.

See [Setup](../guides/setup.md) and [Deploy on Shadownet](../guides/deploy-shadownet.md), [Test factory on Shadownet](../guides/test-factory-shadownet.md) for full context.

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
