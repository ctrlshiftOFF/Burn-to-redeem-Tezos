# Session 05 — Admin & my-campaigns

## Objective

Audit platform admin dashboard (`/admin`) and creator campaign list (`/my-campaigns`): access gating, on-chain admin operations, input validation, and creator-facing campaign management UX.

## Scope (in)


| Path                              | Focus                                                  |
| --------------------------------- | ------------------------------------------------------ |
| `src/app/admin/page.tsx`          | Admin dashboard, tabs, gates                           |
| `src/components/admin/*`          | Overview, campaigns, settings tabs, shared UI          |
| `src/hooks/use-platform-admin.ts` | Admin detection from factory storage                   |
| `src/lib/factory.ts`              | Admin entrypoints: fees, recover, propose/accept admin |
| `src/lib/campaign-lifecycle.ts`   | Campaign status in lists                               |
| `src/app/my-campaigns/page.tsx`   | Creator's campaigns                                    |
| `src/lib/format-tez.ts`           | Fee input conversion                                   |




## Out of scope (out)

- Contract admin logic implementation (Session 01) — verify UI calls correct entrypoints only
- Public burn/redeem terminal (Session 04)
- Deploy scripts (`set-platform-fee.js` covered lightly; full script audit in Session 06)



## Work mode



### Pass 1 — Audit only

1. Confirm admin gate is UI-only but on-chain enforces permissions (expected).
2. List every admin action → factory entrypoint → required signer.
3. Review my-campaigns data source and links.
4. Report to `findings/session-05-report.md`.



### Pass 2 — Fixes (stakeholder-approved only)



### Pass 3 — Validation

```bash
npm run lint
npm run build
```

Manual tests (platform admin wallet on Shadownet):

- [x] Non-admin wallet sees access denied
- [x] Pending admin accept flow works
- [x] View campaigns list loads
- [x] Settings: fee / split changes (if safe on testnet)
- [x] my-campaigns shows only connected creator's campaigns



## Detailed checklist



### Access control (`use-platform-admin.ts`, `admin/page.tsx`)

- [ ] `isAdmin` compares `userAddress` to `wallets.platformWallet` from chain
- [ ] Not connected → connect prompt
- [ ] No factory address → clear config error
- [ ] `isPendingAdmin` → accept admin screen
- [ ] Non-admin cannot see dashboard actions (UI); contract rejects unauthorized txs
- [ ] No reliance on `NEXT_PUBLIC_PLATFORM_WALLET` unless implemented



### Admin operations


| Action                 | Entrypoint                       | Checks                       |
| ---------------------- | -------------------------------- | ---------------------------- |
| Set platform fee       | `set_platform_fee`               | Bounds, mutez input          |
| Set redeem fee split   | `set_redeem_fee_split`           | 0–100%, sum logic            |
| Set default fee split  | `set_default_fee_split`          | Platform-only campaigns      |
| Set community wallet   | `set_community_wallet`           | Valid address                |
| Propose / accept admin | `propose_admin` / `accept_admin` | Two-step flow                |
| Recover tez            | `recover_tez`                    | Confirmation in UI           |
| Recover tokens         | `recover_tokens`                 | Confirmation, KT1 + token id |


- [ ] Destructive actions require explicit user confirmation
- [ ] Pending operation state prevents double-submit
- [ ] Errors surfaced in `AdminErrorBanner`
- [ ] Loading states during chain reads



### Admin campaigns tab

- [ ] Lists campaigns from factory
- [ ] Filter by status (open / closed / etc.)
- [ ] Links to `/burn/[campaign_id]` work
- [ ] Closed campaign detection matches lifecycle helpers



### Admin overview tab

- [ ] Factory balance, next campaign id, fee config accurate
- [ ] No stale data after settings change (reload)



### my-campaigns (`my-campaigns/page.tsx`)

- [ ] Requires wallet connection
- [ ] Fetches campaigns for connected address only
- [ ] Empty state copy clear
- [ ] Error handling on fetch failure
- [ ] Share links correct



### UX & copy

- [ ] All strings in English
- [ ] Address truncation consistent (`admin-ui` helpers)
- [ ] Mobile layout acceptable



## Deliverables

1. Report `findings/session-05-report.md` (IDs `S05-001`, …)
2. Admin action matrix: UI handler → factory method → on-chain guard
3. Manual test notes (admin + non-admin wallets)



## Exit criteria

- [ ] Stakeholder reviewed report (decision/risk level)
- [ ] Admin flows verified on testnet with real platform wallet
- [ ] No open blocker on missing confirmation for recover operations
- [ ] Master README updated