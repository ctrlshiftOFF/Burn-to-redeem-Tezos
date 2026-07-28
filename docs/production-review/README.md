# Production readiness review

Structured audit plan for Burn-to-Redeem Tezos before production deployment. Work in **small sessions** with stakeholder validation between each pass — do not run the full review in a single agent conversation.

## How to use

1. Pick the next session from the **execution order** below (not necessarily 1 → 6).
2. Open the session file and run **Pass 1 (audit only)** — no code changes.
3. Review the generated report in [`findings/`](findings/).
4. Approve specific items at stakeholder level (decision/risk), then run **Pass 2 (fixes)** for those items only.
5. Run validation commands from the session file.
6. Update the status table in this file before moving on.

### Agent prompts (copy-paste)

**Pass 1 — audit:**

```text
Read docs/production-review/session-NN-<name>.md and execute Pass 1 only (read-only audit).
Write the report to docs/production-review/findings/session-NN-report.md.
Do not edit source code.
```

**Pass 2 — fixes:**

```text
Read docs/production-review/findings/session-NN-report.md.
Apply only findings [IDs you approve] from that report.
Run the session validation commands and update the report with results.
```

## Execution order (recommended)

| Order | Session | Why first |
|-------|---------|-----------|
| 1 | [02 — API & security](session-02-api-security.md) | `/api/redeem` and env defaults are the highest immediate risk |
| 2 | [01 — Contracts & factory.ts](session-01-contracts.md) | On-chain ↔ UI alignment is the foundation |
| 3 | [04 — Burn / redeem & terminal](session-04-burn-redeem.md) | Core end-user flow |
| 4 | [03 — Create wizard](session-03-wizard.md) | Creator flow, complex validations |
| 5 | [05 — Admin & my-campaigns](session-05-admin.md) | Platform operations |
| 6 | [06 — Release gate](session-06-release-gate.md) | Docs, build, E2E, deploy checklist |

## Session index

| # | Session | Scope |
|---|---------|-------|
| 01 | [Contracts & factory.ts](session-01-contracts.md) | `contracts/`, `src/lib/factory.ts` |
| 02 | [API & security](session-02-api-security.md) | `src/app/api/`, env, `next.config.js` |
| 03 | [Create wizard](session-03-wizard.md) | `src/app/create/wizard/` |
| 04 | [Burn / redeem & terminal](session-04-burn-redeem.md) | `/burn`, campaign interface, hooks |
| 05 | [Admin & my-campaigns](session-05-admin.md) | `/admin`, `/my-campaigns` |
| 06 | [Release gate](session-06-release-gate.md) | Docs, scripts, build, E2E, deploy |

## Status tracker

Update after each session. Severity: `blocker` | `major` | `minor` | `nit`.

| Session | Pass 1 (audit) | Pass 2 (fixes) | Stakeholder approval | Open blockers |
|---------|----------------|----------------|--------------------|---------------|
| 01 Contracts | `done` | `done` | `done` | — |
| 02 API & security | `done` | `done` | `done` | — |
| 03 Wizard | `done` | `done` | `done` | — |
| 04 Burn / redeem | `done` | `done` | `done` | — |
| 05 Admin | `done` | `done` | `done` | — |
| 06 Release gate | `done` | `done` | `done` | — |

**Status values:** `pending` · `in progress` · `done` · `blocked` · `skipped`

## Global blockers (rollup)

Findings that must be resolved or explicitly accepted before production. Add rows as sessions complete.

| ID | Session | Severity | Summary | Status |
|----|---------|----------|---------|--------|
| S02-001 | 02 | blocker | Unauthenticated `/api/redeem` can transfer FA2 from creator wallet | fixed |
| S02-002 | 02 | major | `/api/redeem` unused dead code — remove | fixed |
| S02-003 | 02 | major | Mainnet RPC silent defaults when env unset | fixed |
| S02-004 | 02 | major | Objkt proxy routes have no rate limiting/caching | fixed |
| S02-005 | 02 | major | `/api/created/tokens` burn-filter mismatch with docs | fixed |
| S01-001 | 01 | major | Burn-address mismatch between contract and Objkt helper constant | fixed |
| S01-002 | 01 | major | `factory.ts` expects missing `get_redeems` view; UI falls back to 0 | fixed |
| S01-003 | 01 | major | `createAndDeposit` pre-reads campaign id (race under concurrent creates) | fixed |
| S04-001 | 04 | major | Redeem gate misses lifecycle/stock/global constraints; UI can trigger avoidable failing redeems | fixed |
| S03-001 | 03 | major | Wizard silently truncates burn token list to 20 on submit | fixed |
| S03-002 | 03 | major | Missing pre-submit divisibility guard (`reward_deposit % reward_amount`) | fixed |
| S03-003 | 03 | major | Missing pre-submit time-window guard (`start_time < end_time`) | fixed |
| S05-001 | 05 | major | Admin recover actions execute without explicit destructive confirmation | fixed |
| S05-002 | 05 | major | Creator close flow exposes irreversible burn mode without explicit confirmation | fixed |
| S06-001 | 06 | blocker | E2E script uses removed contract entrypoints and cannot validate real flow | fixed |
| S06-002 | 06 | blocker | Contract-test execution path is inconsistent/broken from Windows workflow | fixed |
| S06-006 | 06 | major | `npm run lint` remains interactive and non-deterministic | fixed |
| S02-006 | 02 | minor | Objkt API mappers use `any` broadly and lack shared typed response contracts | fixed |
| S02-007 | 02 | minor | Some API error paths return raw `err.message` to clients | fixed |
| S02-013 | 02 | minor | Duplicate Objkt data layer (API routes and client graph queries diverge) | fixed |
| S02-014 | 02 | minor | Session-02 lint/config alignment item remains open in report history | fixed |
| S02-015 | 02 | minor | Dependency advisories in wallet/network stack require triage or acceptance | fixed |
| S02-016 | 02 | nit | Portuguese comment remains in `next.config.js` | fixed |
| S02-017 | 02 | nit | CSP `connect-src` is broad and should be narrowed/documented | fixed |
| S05-003 | 05 | minor | Admin inputs still need stronger deterministic client-side validation | fixed |
| S05-004 | 05 | minor | `getCampaignsByCreator()` still performs full-scan then client-side filter | fixed |
| S06-007 | 06 | major | Dependency security advisories remain untriaged (includes critical/high) | fixed |

## Production exit criteria

All must be true before deploy:

- [x] No open **blocker** in the rollup table above
- [x] `npm run lint` passes
- [x] `npm run test` passes
- [x] `npm run build` passes
- [x] Contract tests pass in WSL (`npm run contracts:test`)
- [ ] E2E checklist in [session 06](session-06-release-gate.md) completed on target network — external round runs from the [community test form](../guides/community-test-form.md)
- [ ] Environment variables documented and set for production (no accidental mainnet defaults)
- [x] Stakeholder approval on each session report (decision + risk acceptance; optional smoke test)

## Stakeholder approval model

Stakeholder approval in this review is intentionally **non-technical**. It does not require code review.

- Confirm product decisions (for example: remove legacy route, accept/defer minor findings).
- Accept technical evidence in reports (`test`, `build`, and session validation results).
- Optionally run smoke tests on target network (wallet connect, create, burn, redeem happy path).
- Explicitly accept any remaining `open` findings before production.

## Findings reports

Generated reports live in [`findings/`](findings/). One report per session after Pass 1; update after Pass 2 with fix status.

## Related docs

- [Community test form](../guides/community-test-form.md) — tester-facing QA form for the open Shadownet round
- [Factory security](../architecture/contracts/factory-security.md)
- [Contract audit v2](../../contracts/audit/audit_reportv2.md)
- [Environment variables](../reference/environment-variables.md)
- [API routes](../reference/api-routes.md)

---

*Burn-to-Redeem Tezos · production review plan · 2026-07-07*
