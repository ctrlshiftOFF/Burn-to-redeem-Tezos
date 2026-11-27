# Burn to Redeem - Tezos

This project implements an interface for **Burn to Redeem** on the Tezos blockchain: users burn specific tokens (FA2) and redeem other tokens in exchange, through a **Factory** contract that manages campaigns by `campaign_id`.

## Features

- **Factory on-chain:** Create campaigns via `create_and_deposit` (configurable platform fee), burn and redeem per campaign
- **Campaign page:** Shareable link `/burn/[campaign_id]` — campaign data read from the contract (get_campaign, get_redeem_credits)
- **Create (wizard):** Form at `/create` with objkt.com collections/tokens; same FA2 contract for burn and reward; burn tokens not selectable as reward
- **Admin dashboard:** `/admin` for platform wallet operations (fees, wallets, recover actions, campaign overview)
- **Creator dashboard:** `/campaigns` for campaign history and close-withdraw actions (`/my-campaigns` redirects)
- Modern interface with animations and LCD-style panels. Desktop keeps three panels; a phone uses one guided terminal for home and campaign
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
| `/` | Home — landing / attract (`CampaignInterface`) |
| `/create` | Wizard to create campaigns — submits to Factory (`create_and_deposit`) |
| `/create/preview` | Draft campaign preview |
| `/burn/[campaign_id]` | Burn/redeem page for a campaign — Factory data, on-chain burn/redeem |
| `/campaigns` | Creator campaign list and close/withdraw actions |
| `/my-campaigns` | Redirects to `/campaigns` |
| `/admin` | Platform admin dashboard for fee/config/recovery operations |

## Documentation

Documentation (architecture, setup, deploy, platform fee, roadmap) is in [docs/](docs/). Index: [docs/README.md](docs/README.md).

## License

[MIT](LICENSE)

---

*Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-07-17*
