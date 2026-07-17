# Home page structure

The home page (`/`) is the **landing / attract** surface for Burn-to-Redeem. It renders `CampaignInterface` **without** a campaign. Real burn and redeem happen on `/burn/[campaign_id]`.

Simulation mode (localStorage scheme) was removed ([ADR-006](../architecture/decisions.md#adr-006)).

## Layout

- **Root:** `src/app/page.tsx` — `AppChrome` + `Suspense` around `<CampaignInterface />`.
- **Component:** `src/components/campaign-interface/` → `LcdTerminalLayout` (three LCD panels on desktop).
- **Chrome:** Shared header/footer via `src/components/layout/app-chrome.tsx`.

## Interface blocks

### Main area: three panels (desktop)

Layout owned by `LcdTerminalLayout` (`layouts/lcd-terminal/`):

| Panel | Role |
|-------|------|
| **Control** | Terminal log, ON/OFF, typed commands (`HELP`, `STATUS`, …) |
| **Burn** | Attract / empty state on home; on campaign pages: selection grid + confirm carousel |
| **Redeem** | Reward / status panel |

On home (no campaign), the terminal runs landing attract content (`landing-attract.ts` / `landing-attract-display.tsx`). Wallet connection is available; there is no factory burn/redeem without a campaign id.

### Campaign mode (not home)

When `CampaignInterface` receives campaign props (from `/burn/[campaign_id]`):

- Burn panel: grid select → carousel confirm → BURN → `factory.burn_batch`.
- Redeem panel: credits + REDEEM / BATCH → `factory.redeem`.

See [Burn-redeem structure](burn-redeem-structure.md) and [UI ↔ Factory flow](../architecture/flow-ui-factory.md).

## Data flow

| Surface | Tokens / reward | Wallet | Burn / redeem |
|---------|-----------------|--------|----------------|
| Home `/` | Attract / empty | Optional | None (no campaign) |
| `/create/preview` | Draft preview | Optional | None (preview only) |
| `/burn/[campaign_id]` | Factory + balances | Required for txs | **factory.burn_batch** / **factory.redeem** |

## Files involved

- **Page:** `src/app/page.tsx`
- **Shell:** `src/components/campaign-interface/campaign-interface.tsx`
- **Layout:** `src/components/campaign-interface/layouts/lcd-terminal/`
- **State:** `src/hooks/use-burn-redeem-state.ts`
- **Context:** `src/context/tezos-context.tsx`

---

*Burn-to-Redeem Tezos documentation · 2026-07-17*
