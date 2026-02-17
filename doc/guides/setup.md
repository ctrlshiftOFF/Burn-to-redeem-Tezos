# Setup and execution

- **[Deploy on Shadownet](deploy-shadownet.md)** — Deploy the Factory contract on Tezos Shadownet testnet.
- **[Test the factory on Shadownet](test-factory-shadownet.md)** — E2E test: create_and_deposit, burn and redeem (Node script). **Set platform fee:** after deploy, use `scripts/set-platform-fee.js` (e.g. 5 tez).

## Prerequisites

- Node.js (version compatible with Next.js 14)
- npm (or yarn/pnpm)

## Installation

```bash
npm install
```

## Development

```bash
npm run dev
```

Opens at `http://localhost:3000`.

- **Home:** `/` — Burn-to-Redeem interface (3 panels). With simulation scheme (from `/create`), shows real tokens and mock process.
- **Create:** `/create` — Campaign creation wizard (Factory `create_and_deposit`) or simulation (localStorage).
- **Burn by campaign:** `/burn/[campaign_id]` — Burn/redeem page for a campaign (Factory data; TzKT or RPC for tokens).

## Production build

```bash
npm run build
npm start
```

## Environment variables

**Frontend (Shadownet / factory):**

- `NEXT_PUBLIC_FACTORY_ADDRESS` — Factory contract address (KT1...) deployed on the testnet. See [Deploy on Shadownet](deploy-shadownet.md).
- `NEXT_PUBLIC_TEZOS_RPC_URL` — Network RPC (e.g. `https://rpc.shadownet.teztnets.com`). Used by Taquito/Beacon in the browser.

**Backend (redeem and APIs that depend on creator):**

- `.env.local` (or `.env`): `CREATOR_PRIVATE_KEY`, `CREATOR_ADDRESS`; optional: `TEZOS_RPC_URL`.  
  See [API routes — Environment variables](../reference/api-routes.md#environment-variables-backend).

For **front + simulation only** (Create and Home in simulation mode) you do not need to set keys; Beacon wallet is used only in the browser. To use the factory on-chain, set `NEXT_PUBLIC_FACTORY_ADDRESS` and `NEXT_PUBLIC_TEZOS_RPC_URL`.

## Notes

- Without `CREATOR_PRIVATE_KEY`, the `/api/redeem` API cannot sign; the build may show a warning.
- The front uses Beacon (wallet in browser); no key configuration is needed on the front to connect the wallet.
- External images: `next.config.js` includes `remotePatterns` for `placekitten.com` and `ipfs.io` (token images).

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
