# Burn to Redeem — Tezos

Burn specific FA2 tokens and redeem others through on-chain campaigns. A **Factory** contract on Tezos owns each campaign. The Next.js app is the terminal people use to create a campaign, burn, and redeem.

The current network target is **Shadownet**. Ghostnet is deprecated. Mainnet is not the release target until the [v1 production scope](docs/updates/v1-production-scope.md) gate passes.

## What you can do

- **Create a campaign.** The wizard at `/create/wizard` picks burn and reward collections from objkt, sets the redeem fee, limits, name, and slug, then calls Factory `create_and_deposit`. Burn and reward can be different FA2 contracts. The reward token cannot also be in the burn list.
- **Preview before paying.** `/create/preview` renders the real burn/redeem terminal from the wizard draft. It is local only. On-chain actions stay blocked until create.
- **Share a campaign.** `/burn/[campaign_id]` accepts a numeric id or the on-chain slug (`summer-drop-id50`). Burn uses `burn_batch`. Redeem uses `redeem`.
- **Run your campaigns.** `/campaigns` lists them and exposes close / withdraw for the creator. `/my-campaigns` redirects there.
- **Operate the platform.** `/admin` covers fees, wallets, recovery, and the campaign overview for the Factory admin.

## Interface

Desktop and tablet landscape use three LCD panels. A phone uses one guided terminal (`MobileTerminalLayout`) for home and for a campaign, with no page scroll. Wallet connect is Beacon (Temple is the wallet exercised on this build).

## Stack

| Piece | Version in this repo |
|-------|----------------------|
| Node.js | 22+ (required by Taquito 25.2) |
| Next.js | 16.4.6 (App Router, `src/app`) |
| React | 19.3.1 |
| Taquito / Beacon | 25.2 |
| UI | TypeScript, Tailwind CSS, Framer Motion |

## Routes

| Route | What it is |
|-------|------------|
| `/` | Landing terminal. No on-chain campaign. |
| `/create` | Redirects to `/create/wizard`. |
| `/create/wizard` | Campaign wizard. Submits `create_and_deposit`. |
| `/create/preview` | Local preview of the draft. Not a public link. |
| `/burn/[campaign_id]` | Burn and redeem. The segment is a campaign id or a slug. |
| `/campaigns` | Creator list, history, close, and withdraw. |
| `/my-campaigns` | Redirects to `/campaigns`. |
| `/admin` | Platform admin. |

## Repository

| Path | What lives there |
|------|------------------|
| `src/` | App Router pages, UI, Tezos context, Factory client. |
| `contracts/` | SmartPy Factory and FA2 sources, tests, deploy helpers. Compile in WSL. |
| `scripts/` | Node deploy, mint, fee, and factory test scripts. |
| `docs/` | Guides, architecture, reference, product, and status. |

## Run it locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

On-chain create, burn, and redeem also need a Factory address and an RPC in `.env` or `.env.local`:

- `NEXT_PUBLIC_FACTORY_ADDRESS` — Factory KT1 on the target network
- `NEXT_PUBLIC_TEZOS_RPC_URL` — for example `https://rpc.shadownet.teztnets.com`

Wallet keys stay in the browser. Deploy scripts use a separate key. See [Getting started](docs/getting-started.md) and [Environment variables](docs/reference/environment-variables.md).

Contract compilation does not run on Windows. Use WSL Ubuntu and [Deploy on Shadownet](docs/guides/deploy-shadownet.md).

## Documentation

Index: [docs/README.md](docs/README.md).

- [Setup](docs/guides/setup.md)
- [Deploy the Factory on Shadownet](docs/guides/deploy-shadownet.md)
- [Architecture](docs/architecture/README.md) and [decisions](docs/architecture/decisions.md)
- [Product features](docs/product/README.md)
- [v1 scope and open work](docs/updates/v1-production-scope.md)

## License

[MIT](LICENSE)

## Still open

The app runs on Shadownet. A phone can still fail burn or redeem with `contract.non_existing_contract`; that cause is unproven. Public leaderboard scope is undecided. Details stay in [mobile strategy](docs/updates/mobile-strategy.md) and [v1 production scope](docs/updates/v1-production-scope.md).

---

*Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-12-02*
