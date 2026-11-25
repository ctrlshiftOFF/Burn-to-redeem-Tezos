# Home page structure

The home page (`/`) is the **landing / attract** surface for Burn-to-Redeem. It renders `CampaignInterface` **without** a campaign. Real burn and redeem happen on `/burn/[campaign_id]`.

Simulation mode (localStorage scheme) was removed ([ADR-006](../architecture/decisions.md#adr-006)).

## Layout

- **Root:** `src/app/page.tsx` — `AppChrome` (`showBrackets={false}`) + `Suspense` around `<CampaignInterface />`.
- **Component:** `src/components/campaign-interface/` → `LcdTerminalLayout` (three LCD panels on desktop and tablet landscape) or `MobileTerminalLayout` (phone portrait and narrow viewports). Home and campaign share that switch.
- **Chrome:** Shared HUD via `src/components/layout/app-chrome.tsx`. The brand badge links to `/`. Corner brackets are off on `/`, `/burn/[id]`, and `/create/preview` (kept on wizard / campaigns). Live campaigns pass `chromeTitle` (campaign name) in its own capsule at chrome height, left-aligned with the OPERATOR panel on `/burn/[id]` (desktop). On mobile the name lives in the guided shell, not the HUD capsule. The wizard uses `chromeTitleAlign="brackets"`. On `xl+`, **Deploy**, the brand badge, and `ChromeWalletControl` share one row at the inner corner of the L. Below `xl`, the in-flow header is the menu and the full `B·R·N` / logo / `R·D·M` badge. Deploy stays on the desktop flank only. Nothing is placed inside the brand badge.

## Interface blocks

### Main area: three panels (desktop)

Layout owned by `LcdTerminalLayout` (`layouts/lcd-terminal/`):

| Panel | Role |
|-------|------|
| **Control** | Terminal log, ON/OFF, typed commands (`HELP`, `STATUS`, …) |
| **Burn** | Attract / empty state on home; on campaign pages: selection grid + confirm carousel |
| **Redeem** | Reward / status panel |

On home (no campaign), the terminal runs landing attract content (`landing-attract.ts` / `landing-attract-display.tsx`). Wallet connection is available; there is no factory burn/redeem without a campaign id. On mobile, home and campaign share `MobileTerminalLayout`. Controls are square. DEPLOY / INDEX / BATCH / STATUS / GUIDE are text labels on a darker green band attached to the activity window, and the primary action is a square button fixed to the bottom, 8px above the screen edge. On mobile the artwork tries the original IPFS file first (`https://gateway.pinata.cloud/ipfs/<cid>`) before the Objkt CDN list. Desktop still starts at the CDN. The shell is locked to the visible viewport (`100dvh`) so the page does not scroll. The activity window is a fixed rectangle (`h-32`); its log is left-aligned and scrolls only when the text is taller than the window. The module window fills the space under the tabs, on and off, and does not scroll — redeem content scales to fit. On mobile the burn selection step fills that same window: a status bar sits flush at the top and the tokens sit below it in a 3-column grid with gaps and borders. Burn confirm and the redeem preview share a 160px square that can shrink to the panel; the artwork stays inside that frame with object-contain. Page fades are gone. Switching Burn and Redeem remounts the module so the scroll gesture does not stick. On a 390×844 phone the bottom module measured about 478px because it fills the leftover height. Off-state panels use `#0a290a` at 55%. Mobile burn or redeem can still raise `proto.025-PsUshuai.contract.non_existing_contract` with the same RPC and addresses as desktop; that cause is unproven (`docs/updates/mobile-strategy.md` §2.5).

### Campaign mode (not home)

When `CampaignInterface` receives campaign props (from `/burn/[campaign_id]`):

- AppChrome shows on-chain campaign `name` at chrome height, left-aligned with the panels (`chromeTitle`); footer links match home (`showFooter`).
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

*Burn-to-Redeem Tezos documentation · 2026-11-25*
