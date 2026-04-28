# Product — Features

Summary of product features: Home, Simulation, Create, Wallet, and APIs.

## Summary

| Feature | Where | Description |
|---------|--------|-------------|
| **Burn-to-Redeem (Home)** | `/` | Main interface: banner, 3 panels; simulation mode (localStorage) or mock |
| **Burn by campaign** | `/burn/[campaign_id]` | Campaign page: Factory data, burnable tokens (TzKT or RPC), `burn_batch` and `redeem({ campaign_id, quantity })` (fee once per tx) |
| **Simulation** | `/` (with Create data) | Scheme saved in localStorage; real tokens (objkt), mock burn process; wallet optional |
| **Create campaign** | `/create` | Wizard: create_and_deposit on Factory (fee via get_platform_fee); same contract for burn/reward; or Simulate (saves scheme and redirects to home). “Simulate Burn-to-Redeem page” |
| **Wallet** | Context + UI | Beacon Wallet; used on home, Create and /burn/[campaign_id] |
| **APIs** | `src/app/api/` | Contracts/tokens (objkt), tokens by address (objkt/TzKT; RPC fallback on Shadownet) |

## Home page (`/`)

- **Component:** `BurnRedeemInterface`.
- **Structure:** See [Home page structure](../reference/home-page.md).
- **Summary:** Banner (image, name, scheme description); in simulation: badge, time window, Total max, Max per address. Three panels: (1) Control — LCD with log, ON/OFF button, BURN button; (2) Burn — token dropdown, image preview; (3) Redeem — reward token with image.
- **Data:** With simulation → `simulationScheme` (localStorage); without simulation → `TezosProvider` (burnableTokens, redeemableTokens) or example NFTs.

## Simulation (Create → Home)

1. On `/create` the user fills the form (burn/reward collections, tokens, dates, limits, metadata, image).
2. Clicks **“Simulate Burn-to-Redeem page”**.
3. The app builds a `SimulationScheme` (tokens with real objkt images, metadata, dates, total max, per-address max) and saves it to localStorage, then redirects to `/`.
4. On home, `BurnRedeemInterface` reads the scheme and shows the real tokens in the dropdown (burn) and in the Redeem panel; the BURN button runs only a mock flow (LCD messages, no contract call). Wallet optional.

## Create page (`/create`)

- **Component:** Create Wizard (`/create/wizard`).
- Allows configuring a “scheme” and submitting to the Factory (create_and_deposit) or **simulating** (save scheme and go to home).

### Collections and tokens (objkt.com)

- **Burn:** Shows collections the user **created** (contract) or where they are **co-creator** (token_creator). In collaborative collections, only **tokens the user co-created** appear (filter by `creator_address` on token).
- **Reward:** Only collections where the user **holds tokens**; only tokens they own (to transfer as reward).
- “Open Objkt” collection is hidden. 100% burned tokens (burn address) do not appear.

### Scheme fields

| Field | Meaning |
|-------|---------|
| **Amount per burn** | In “Allow all”: tokens to burn per redeem. In “Specific token”: amount **per token** (input on each selected token card). |
| **Amount per reward** | Number of reward NFTs the user receives **per redeem**. E.g. 1 = one NFT per burn. |
| **Total max** | Maximum **total** redeems for the scheme (0 = unlimited). E.g. 100 = only 100 redeems in total. |
| **Max per address** | Maximum redeems **per wallet** (0 = unlimited). E.g. 1 = each wallet can redeem only once. |
| **Metadata** | Name, description and image of the scheme — shown in the burn-to-redeem page banner. |

### Buttons

- **Simulate Burn-to-Redeem page** — Validates data, saves scheme (with real token images) to localStorage and navigates to `/`.
- **Create Scheme** — Submits to the contract (requires wallet and factory; on-chain logic integrated).

## Wallet and context

- `TezosProvider`: Tezos Toolkit, Beacon Wallet, connect/disconnect, userAddress, burnableTokens, redeemableTokens, burnToken, error.
- Used on home (when not in simulation) and on `/create` (connection and collection/token lists).

## On-chain flow (implemented)

- **Create** → Factory **create_and_deposit** → link `/burn/[campaign_id]`.
- **Burn/Redeem** on `/burn/[campaign_id]`: **factory.burn_batch(params)** and **factory.redeem(campaign_id)** (user must send `sp.amount >= campaign.redeem_fee`). Burnable tokens via TzKT or RPC fallback (e.g. Shadownet).
- **LCD displays** on home remain mock in simulation mode; on `/burn/[campaign_id]` they can be fed with real data (get_redeem_credits, op hash). See [Home page — LCD data](../reference/home-page.md#lcd-displays-mock-vs-real).

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
