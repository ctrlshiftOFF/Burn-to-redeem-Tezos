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

- **Home:** `/` — Burn-to-Redeem campaign interface (3 panels).
- **Create:** `/create` — Campaign creation wizard (`create_and_deposit`).
- **Burn by campaign:** `/burn/[campaign_id]` — Burn/redeem page for a campaign (Factory data; TzKT or RPC for tokens).
- **Admin:** `/admin` — Platform admin dashboard.
- **My campaigns:** `/my-campaigns` — Creator dashboard.

## Production build

```bash
npm run build
npm start
```

## Environment variables

**Frontend (Shadownet / factory):**

- `NEXT_PUBLIC_FACTORY_ADDRESS` — Factory contract address (KT1...) deployed on the testnet. See [Deploy on Shadownet](deploy-shadownet.md).
- `NEXT_PUBLIC_TEZOS_RPC_URL` — Network RPC (e.g. `https://rpc.shadownet.teztnets.com`). Used by Taquito/Beacon in the browser.

**Scripts / deploy (optional for frontend-only usage):**

- `.env.local` (or `.env`): `DEPLOYER_PRIVATE_KEY`; optional: `TEZOS_RPC_URL`, `FACTORY_ADDRESS`, `FA2_TOKEN_ADDRESS`.  
  See [Environment variables](../reference/environment-variables.md).

For **front-only read mode**, keys are not required and wallet connection remains browser-side via Beacon. To use Factory on-chain flows, set `NEXT_PUBLIC_FACTORY_ADDRESS` and `NEXT_PUBLIC_TEZOS_RPC_URL`.

## Notes

- The front uses Beacon (wallet in browser); no key configuration is needed on the front to connect the wallet.
- External images: `next.config.js` includes `remotePatterns` for `placekitten.com` and `ipfs.io` (token images).

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
