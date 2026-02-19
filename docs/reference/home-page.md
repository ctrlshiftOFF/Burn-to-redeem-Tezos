# Home page structure

The home page (`/`) is the **Burn-to-Redeem** interface: the user turns the “system” on, chooses a token to burn and triggers the process (burn → reward). The main component is `BurnRedeemInterface` (`src/components/burn-redeem-interface.tsx`).

## Layout

- **Root:** `src/app/page.tsx` — `<main>` with black background and `<Suspense>` around `<BurnRedeemInterface />`. No navbar; minimal header.
- **Background:** Background image (`/toxic-img.jpg`) with dark overlay; content in `z-20` with `max-w-7xl`, centred.

## Interface blocks (top to bottom)

### 1. Simulation bar (when there is a simulation scheme)

- **Condition:** `simulationScheme` exists (localStorage, from `/create` form → “Simulate Burn-to-Redeem page”).
- **Content:** Badge “Simulation mode — real token data, mock process” and link “Exit simulation” (clears scheme and navigates to `/create`).

### 2. Scheme banner

- **Image:** Scheme URL (create metadata) or placeholder (placekitten). If `data:` (file preview), uses `<img>`; otherwise Next.js `<Image>`.
- **Text:** Scheme name and description (when present).

### 3. Scheme info (simulation only)

- Time window (start / end).
- **Total max:** Maximum total redeems (0 = unlimited).
- **Max per address:** Maximum redeems per wallet (0 = unlimited).

### 4. Main area: three panels in a row

Layout `flex flex-row`, three equal-width columns (`w-1/3`), fixed height `h-[450px]`, `gap-8`.

#### Left panel — Control (LCD + buttons)

- **LCD display** (green terminal style): header “LCD_TERMINAL”, state indicator, log area with real-time messages (boot, wallet connection, token selection, burn process). Effects: scanline, glitch, typewriter.
- **Buttons:** **ON/OFF (green)** — turns “system” on/off; on turn-on runs boot and may request wallet (Beacon). **BURN (red)** — starts burn for the selected token. In simulation mode it does not call the contract (mock); without simulation it calls context `burnToken`.

#### Centre panel — Burn (token to burn)

- **LCD “BURN_SELECTION”:** **Dropdown** of tokens available to burn. In simulation = `simulationScheme.burnTokens` (real objkt images); without simulation = context `burnableTokens` or example NFTs (placekitten). **Preview** when a token is selected (200×200px image, green overlay, glitch during process). Wallet required when not in simulation.

#### Right panel — Redeem (reward token)

- **LCD “REDEEM_TOKEN”:** Status “READY TO RECEIVE” or “WAITING FOR CONNECTION” (simulation treated as ready). Content: without burn token selected: “SELECT A TOKEN IN THE BURN PANEL”; with selection and reward available: **reward token** image (simulation = `simulationScheme.rewardToken`; otherwise context `redeemableTokens`). 200×200px container, overlay and glitch effects.

## Data flow

| Mode | Tokens to burn | Reward token | Wallet required | “Burn” action |
|------|----------------|--------------|-----------------|----------------|
| Simulation | `simulationScheme.burnTokens` | `simulationScheme.rewardToken` | No | Mock (messages only) |
| Normal (home) | Context `burnableTokens` or exampleNFTs | Context `redeemableTokens` | Yes | `burnToken(id)` (context) |
| **By campaign** (`/burn/[campaign_id]`) | Factory burn_token_ids + burn_amount_by_token_id; TzKT or RPC | get_campaign + get_redeem_credits | Yes | **factory.burn_batch** and **factory.redeem** |

## LCD displays (mock vs real)

The LCD terminals in the three panels currently show **mocked** messages in the burn/redeem flow. The same UI can show **real** data when integrated with the factory (views, op hashes, confirmation state). See [Architecture — UI ↔ Factory flow](../architecture/flow-ui-factory.md).

## Files involved

- **Page:** `src/app/page.tsx` — renders `BurnRedeemInterface` in Suspense.
- **Component:** `src/components/burn-redeem-interface.tsx` — full UI (banner, 3 panels, animations, TypewriterText, simulation logic).
- **Simulation:** `src/lib/simulation-scheme.ts` — `SimulationScheme` type, `getSimulationScheme()`, `saveSimulationScheme()`, `clearSimulationScheme()` (localStorage).
- **Context:** `src/context/tezos-context.tsx` — `useTezos()`, `burnableTokens`, `redeemableTokens`, `burnToken`, `connectWallet`, etc.

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
