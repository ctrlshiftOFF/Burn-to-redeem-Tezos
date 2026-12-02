# Campaign wizard preview (`/create/preview`)

**Status:** In progress — polish chunk landed (restore + banner + empty state); Step 4 fee mode toggle (`Default (0)` / `Custom`) + min-fee guidance now in wizard; mobile is nested dropdowns inside the corner brackets, with a fixed shorter action bar; desktop prompt and mobile rail share one mono log (`> SS LVL code message`); Shadownet E2E + device review still open  
**Scope:** App only (`/create/wizard` → `/create/preview`); no contract changes  
**Depends on:** Wizard form data + `sessionStorage` draft  
**Related:** [campaign-name-slug.md](campaign-name-slug.md) (name/slug in draft); [v1-production-scope.md](v1-production-scope.md)  
**Last updated:** 2026-12-02

Lets the creator **see the full burn/redeem UI** with the real tokens and settings chosen in the wizard **before** paying the platform fee and calling `create_and_deposit`. Preview is local only — **not** a shareable live link.

---

## 1. Closed decisions

| Topic | Decision |
|-------|----------|
| Where | Dedicated route `/create/preview` (full viewport, same `CampaignInterface` as `/burn/[id]`) — not an in-wizard modal |
| Data | Real wizard selections (burn tokens, reward, limits, fee, name/slug) — no mock placeholders |
| Share | No public link while draft-only; share X/Twitter only after on-chain create |
| On-chain | Burn/redeem actions blocked in preview mode |
| Return to wizard | Draft in `sessionStorage` restores form on `/create/wizard` mount (lands on review) |
| Redeem UI in preview | Simulated credits (`credits_per_redeem`) so the redeem panel is explorable; txs still blocked |

---

## 2. What is implemented

| Piece | Path |
|-------|------|
| Draft lib | `src/lib/campaign-preview-draft.ts` (`sessionStorage`, restore helpers) |
| Preview page | `src/app/create/preview/page.tsx` |
| Banner | `src/components/campaign-preview-banner.tsx` — campaign name + **Ready to create** → wizard |
| Chrome | Preview uses `AppChrome showBrackets={false}` (same as home / burn) |
| Wizard entry | Review step → **Preview** button |
| Wizard restore | Mount hydrates form + stubs from draft; reloads token lists when wallet/collections ready |
| Draft clear | `clearCampaignPreviewDraft()` after successful `create_and_deposit` |
| Props | `CampaignProps.isPreview` — blocks on-chain burn/redeem |
| Step 4 fee/credits copy | Selecting a reward token sets the deposit to the largest multiple of editions-per-redeem that fits the wallet balance. Closed rows read **Redeem fee** (`Default · collector pays X ꜩ` or `Custom · X ꜩ`), **N credit(s)**, and **N edition(s)**. Inside the fee row: live **Collector pays X · You earn Y**. The **(?)** on You earn expands the split in place under that line (creator / community / platform, surcharge and cap). **Default (0)** hides the value field. **Custom** keeps the field open while typing; empty or 0 on blur returns to default; a value below `redeem_fee_default` shows the minimum-fee alert. Once the deposit is valid, the step INFO line states the recipe (`N credit redeems N edition. Deposit covers N redeems. Collector pays X ꜩ`). A scarcer pool keeps the burns-stop notice. Learn more: credits / editions / deposit. Review lists credits with the reward terms. Splits not in preview draft. |
| Step rail + create gate | Steps 01–06 and Next/Back stay open. A step turns amber after it is opened while invalid, or when review opens (every failing step lights up). **Create campaign** stays disabled until the list is empty. **Preview** still opens when the only problem is burn supply vs deposit. Deposit must satisfy `floor(maxCredits / creditsPerRedeem) × editionsPerRedeem >= deposit` for the burn editions that exist today. A scarcer reward pool is allowed (burns stop on-chain once the pool is backed). |
| Wizard log | Desktop prompt and the mobile rail read one `WizardNotice` list (`step`, `code`, `level`, `message`). A line is `> SS LVL code message` in 11px mono. Levels: `ERR`, `WARN`, `INFO`, `HINT`. A fill-in `HINT` is one line: the open menu’s issue, or the first gap on the step when no menu is open. It stays hidden once that gap is valid or already listed as `ERR`. Optional blanks (empty time window, max per address `0`, default fee) produce no hint. Step 2 adds an INFO line once a burn token is selected (`N edition burns for 1 credit. Up to N credits.`). Step 5 adds an INFO line for the window and the per-wallet cap (`Stays open until closed. Unlimited redeems per wallet.`), including when those fields are still the defaults. A time-window error replaces that line. Review with an empty issue list shows one `INFO ready` line, “Ready to create.” `name` and `slug` are separate codes. `reward-capacity` is one line, not a second banner. Preview and Create reveal that log instead of `window.alert`. A deploy failure is `ERR deploy` on review. On mobile a lone hint is one quiet line; errors keep the amber rail. |
| Wizard layout | `/create/wizard` steps use `WizardStepShell`: left context, center selection. Desktop (`xl+`) is two columns. Config rows and Learn more share one accordion: opening one closes the others, and opening Learn more closes every row. The title and config rows stay fully visible and never scroll. Learn more stays pinned at the bottom of the left column and only its own text scrolls inside the box, so it never covers the rows. On `xl+`, steps 5 and 6 keep summary rows on the left (`body="detached"`, fields live in the center column). The right column shows every block at once, stacked and divided by rules. The open row highlights its section (green label, tint, brighter rule). Learn more or no row open leaves the same panel without a highlight. Step 6 is a read-only dashboard, not a form: the same sections (identity, time and limits, burn, reward, reward terms, platform fee, and the campaign link once created) Burn and reward show only token art. One to three cards are each about one sixth of the row and do not stretch to fill it. Four or more switch to a denser grid, still smaller than that, that fits up to 20. Identity and time limits are full-width frames: each field sits on one line with the label beside the value and a divider under the row. The slug line shows the slug base. Deploy fee is a single section label with the amount large beside it. The frame below lists the full factory address. The left menu label is Deploy fee. Reward terms is a vertical list. The center column scrolls on its own. On `xl+`, a bottom bar sits under the center column only: a fixed mono log on the left, near the bottom of the step frame with a small gap, with Back/Next vertically centered in that box (extra lines scroll inside it), Back/Next (and review Preview / Create / Open campaign) on the right. The log lists every revealed error from any step, then one fill-in hint for the open menu, or for the first gap when no menu is open. A valid step adds no hint. Review with nothing left to fix says it is ready to create. A line from another step opens that step. Step 4 adds an INFO recipe line once the deposit is valid (credits, editions, redeems covered, collector pays). A scarcer pool keeps the burns-stop notice. An empty collection can show its “why none” note instead of the log while nothing else needs attention. Below `xl`, the center column is hidden and each section is a dropdown. The first row that still needs a choice opens on arrival, including on a phone, and only when that row is actually on screen. Number fields use the same minus / value / plus box as the token cards. The desktop log and Back/Next are 40px tall, and the log line sits vertically centered in that box. The body renders inside that dropdown. Nested rows (step 4 fee, credits, editions inside Selection status) do not close their parent. There is no sibling Reward token row. The log box is desktop-only. Below `xl`, the same lines sit in a thin amber banner under the step rail, with a gap so the banner is not in the tab hit area. It does not cover the tabs. A lone hint is one quiet line instead of the amber rail. The line under the rail stays one row (`> SS LVL code message`). A tap opens a sheet with every line, including hints. The outer step frame (border and glass) is desktop-only. Content, rules, and the step rail sit inside the corner brackets (`px-9` / `sm:px-11`). Back/Next (and review Preview / Create / Open campaign) are shorter and fixed to the bottom of the viewport, inside that same inset. On small screens a black veil covers the button bar and everything below it, and a short fade above that bar goes fully opaque before the buttons. Desktop keeps the bar in the flow, under the scrolling column. The mobile header is the hamburger plus the full Burn / Redeem wordmark around the Tezos mark. Deploy is not repeated under it. There is no lone logo button. The page does not scroll horizontally, card borders are not clipped by that inset, and the green scrollbar sits clear of the dropdowns. Collection and token art are fetched as the original GIF/PNG/JPEG (artifact before the display still). The flame SVG is only the last resort. The token grid shows one artwork alone, two side by side, and three per row from the `sm` breakpoint up. The narrowest screens stay at two columns so the edition stepper still fits on the card. |

---

## 3. Still open

| Item | Notes |
|------|-------|
| End-to-end QA | Full pass: wizard → Preview → Ready to create → Create on Shadownet (**blocked** while network stalled) |
| Mobile | Re-test preview + restore on a phone. The burn/redeem shell layout landed 2026-11-25; this wizard pass is separate and device review is still open |
| Share to X after create | Optional post-create CTA — still TBD; not part of draft preview |

---

## 4. Manual check (local, no chain)

1. Fill wizard through review → **Preview**
2. Confirm banner shows campaign name; burn/redeem show preview-only messages
3. **Ready to create** → wizard review with form intact → **Preview** again
4. Open `/create/preview` in a fresh tab with no draft → empty state → **Go to wizard**

---

## 5. Related

- [product/README.md](../product/README.md) — create flow overview
- [flow-ui-factory.md](../architecture/flow-ui-factory.md) — `/create/preview` row
- [session-03-wizard.md](../production-review/session-03-wizard.md) — production-review audit (separate from this feature)

---

*Burn-to-Redeem Tezos documentation · 2026-11-04*
