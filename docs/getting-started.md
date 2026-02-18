# Getting started

This guide gets you from zero to running the Burn-to-Redeem Tezos app (and optionally the Factory on Shadownet).

## Prerequisites

- **Node.js** (version compatible with Next.js 14)
- **npm** (or yarn/pnpm)
- For contract compilation and deploy: **Python 3.10+** and **SmartPy** (see [Deploy on Shadownet](guides/deploy-shadownet.md); on Windows use WSL)

## 1. Clone and install

```bash
git clone <repository-url>
cd Burn-to-redeem-Tezos
npm install
```

## 2. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

- **Home (`/`)** — Burn-to-Redeem interface (three panels). With a simulation scheme (from `/create`), it shows real tokens and a mock process.
- **Create (`/create`)** — Wizard to create a campaign (Factory `create_and_deposit`) or to simulate (localStorage).
- **Burn by campaign (`/burn/[campaign_id]`)** — Burn/redeem page for a campaign (data from Factory; TzKT or RPC for tokens).

For **front-end only** (no Factory), you can use the app in simulation mode: go to `/create`, fill the form, and click “Simulate Burn-to-Redeem page” to be redirected to `/` with mock burn/redeem.

## 3. (Optional) Use the Factory on Shadownet

To create real campaigns and burn/redeem on-chain:

1. **Deploy the Factory** on Shadownet — see [Deploy on Shadownet](guides/deploy-shadownet.md).
2. **Configure environment** in `.env` (or `.env.local`):
   - `NEXT_PUBLIC_FACTORY_ADDRESS=<KT1...>` — Factory contract address.
   - `NEXT_PUBLIC_TEZOS_RPC_URL=https://rpc.shadownet.teztnets.com`
3. Restart the app and connect a wallet (Beacon) configured for **Shadownet**.

## Next steps

- [Setup and environment variables](guides/setup.md)
- [Architecture overview](architecture/overview.md)
- [API reference](reference/api-routes.md)

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
