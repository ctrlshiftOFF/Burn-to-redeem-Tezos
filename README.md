# Burn to Redeem - Tezos

This project implements an interface for **Burn to Redeem** on the Tezos blockchain: users burn specific tokens (FA2) and redeem other tokens in exchange, through a **Factory** contract that manages campaigns by `campaign_id`.

## Features

- **Factory on-chain:** Create campaigns via `create_and_deposit` (configurable platform fee), burn and redeem per campaign
- **Campaign page:** Shareable link `/burn/[campaign_id]` — campaign data read from the contract (get_campaign, get_redeem_credits)
- **Create (wizard):** Form at `/create` with objkt.com collections/tokens; same FA2 contract for burn and reward; burn tokens not selectable as reward
- Modern interface with animations and LCD-style panels
- **Simulation:** Chain-free mode (localStorage) for scheme preview on the home page
- **Shadownet:** Deploy and tests on Shadownet (recommended Tezos testnet; Ghostnet is deprecated); RPC fallback when TzKT does not return balances on Shadownet

## Tech Stack

- Next.js 14
- React 18
- TypeScript
- Tailwind CSS
- Framer Motion
- Taquito (Tezos SDK)

## Development

1. Clone the repository
2. Install dependencies: `npm install`
3. Run the dev server: `npm run dev`

## Main routes

| Route | Description |
|-------|-------------|
| `/` | Home — Burn-to-Redeem in simulation mode (localStorage) or with context data |
| `/create` | Wizard to create scheme/campaign — submits to Factory (`create_and_deposit`) or saves simulation |
| `/burn/[campaign_id]` | Burn/redeem page for a campaign — Factory data, on-chain burn/redeem |

## Documentation

Documentation (architecture, setup, deploy, platform fee, roadmap) is in [docs/](docs/). Index: [docs/README.md](docs/README.md).

## License

[MIT](LICENSE)

---

*Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
