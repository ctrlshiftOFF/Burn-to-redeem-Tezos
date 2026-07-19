# Session 04 — Burn / redeem & terminal

## Objective

Audit the end-user burn-to-redeem experience: campaign page, LCD terminal interface, state hook, redeem math, lifecycle rules, and transaction flows (burn, redeem, batch).

## Scope (in)


| Path                                                       | Focus                        |
| ---------------------------------------------------------- | ---------------------------- |
| `src/app/page.tsx`                                         | Home / simulation entry      |
| `src/app/burn/[campaign_id]/page.tsx`                      | Campaign page, data loading  |
| `src/components/campaign-interface/`                       | Layout orchestration         |
| `src/components/campaign-interface/layouts/lcd-terminal/*` | All terminal modules         |
| `src/hooks/use-burn-redeem-state.ts`                       | Boot, burn, redeem timelines |
| `src/lib/burn-redeem-types.ts`                             | `CampaignProps`              |
| `src/lib/campaign-lifecycle.ts`                            | Open / closed / grace        |
| `src/lib/redeem-math.ts`                                   | Redeem limits                |
| `src/lib/glitch-utils.ts`                                  | Terminal aesthetic helpers   |
| `src/components/sections/burn-section.tsx`                 | If used                      |
| `src/components/sections/redeem-section.tsx`               | If used                      |
| `docs/reference/burn-redeem-structure.md`                  | Architecture accuracy        |


### Existing tests (extend if gaps found)

- `src/lib/redeem-math.test.ts`
- `src/lib/campaign-lifecycle.test.ts`
- `src/components/campaign-interface/layouts/lcd-terminal/terminal-commands.test.ts`
- `src/components/campaign-interface/layouts/lcd-terminal/terminal-errors.test.ts`

## Out of scope (out)

- Create wizard (Session 03)
- Admin panel (Session 05)
- Contract changes (Session 01)

## Work mode

### Pass 1 — Audit only

1. Trace data flow: URL → `get_campaign` → `CampaignProps` → `useBurnRedeemState`.
2. Verify burn and redeem call correct `factory.ts` methods with correct fees.
3. Exercise terminal commands mentally / via existing tests; list untested commands.
4. Report to `findings/session-04-report.md`.

### Pass 2 — Fixes (stakeholder-approved only)

### Pass 3 — Validation

```bash
npm run test
npm run lint
npm run build
```

Manual E2E (Shadownet, existing campaign):

- [ ] Open `/burn/[id]` — campaign loads
- [ ] Power on → boot sequence → status lines correct
- [ ] Select burn token(s) → burn → credits update
- [ ] Redeem → reward received
- [ ] BATCH redeem via terminal prompt
- [ ] Campaign closed / out of window — clear errors
- [ ] Wallet disconnect mid-flow — recover gracefully

## Detailed checklist

### Campaign page (`burn/[campaign_id]/page.tsx`)

- [ ] Invalid `campaign_id` — error UI
- [ ] Factory not configured — clear message
- [ ] `get_campaign` parsing matches `factory.ts`
- [ ] Reward metadata from Objkt (image, name)
- [ ] User burn tokens loaded (Objkt + RPC fallback)
- [ ] Redeem credits from `get_redeem_credits`
- [ ] Refetch after successful tx

### Lifecycle (`campaign-lifecycle.ts`)

- [ ] Before `start_time` — burn/redeem blocked with clear copy
- [ ] After `end_time` — behavior matches contract
- [ ] Grace period messaging for creator withdraw
- [ ] `isCampaignClosed` aligned with on-chain `ended_at` / limits

### Redeem math (`redeem-math.ts`)

- [ ] `computeMaxRedeemable` respects global, per-address, reward pool
- [ ] `MAX_REDEEM_QUANTITY` cap enforced in UI and terminal batch
- [ ] Tests cover edge cases (zero pool, at cap, partial)

### `use-burn-redeem-state.ts`

- [ ] Boot timeline cancellable on power off (no leaked timeouts)
- [ ] Burn flow: select → confirm → tx → UI update
- [ ] Redeem flow: fee included in transaction
- [ ] Batch redeem quantity validation
- [ ] `mapTxError` used for user-facing terminal errors
- [ ] Simulation mode on home vs real campaign props
- [ ] Admin welcome message — only once per session, correct gate

### Terminal modules


| Module                 | Check                                        |
| ---------------------- | -------------------------------------------- |
| `terminal-commands.ts` | All commands parsed; unknown command handled |
| `terminal-errors.ts`   | Taquito + contract errors mapped             |
| `terminal-status.ts`   | Factory address, network, credits display    |
| `terminal-guide.ts`    | Hints match current step                     |
| `terminal-messages.ts` | Copy accurate, English                       |
| `control-panel.tsx`    | Input focus, log scroll, no render loops     |
| `burn-panel.tsx`       | Selection UX, disabled when inappropriate    |
| `redeem-panel.tsx`     | BATCH opens terminal prompt                  |


### Wallet & context

- [ ] `useTezos` provides correct network
- [ ] Wrong network — user warned
- [ ] NFT token type matches FA2 token id + contract

### Performance & a11y

- [ ] Heavy animations (Three.js, glitch) degrade gracefully on low-end devices
- [ ] Terminal readable; focus management for input
- [ ] No `dangerouslySetInnerHTML`

## Deliverables

1. Report `findings/session-04-report.md` (IDs `S04-001`, …)
2. Command coverage table: tested / untested terminal commands
3. Manual E2E notes

## Exit criteria

- [ ] Stakeholder reviewed report (decision/risk level)
- [ ] Burn + redeem happy path verified on target network
- [ ] No open blocker on wrong fee amount or credit accounting in UI
- [ ] `npm run test` passes
- [ ] Master README updated