# Session 06 — Release gate

## Objective

Final gate before production: documentation consistency, scripts, dependency hygiene, automated checks, end-to-end test script, and deploy checklist. No new features — only verify readiness and close remaining gaps from Sessions 01–05.

## Scope (in)

| Path | Focus |
|------|-------|
| `docs/` | Consistency with code (spot-check all reference docs) |
| `docs/reference/code-structure.md` | Known outdated paths |
| `docs/reference/environment-variables.md` | Sync with `.env.example` |
| `docs/reference/api-routes.md` | Including `/api/redeem` decision from Session 02 |
| `README.md` | Routes, setup, accuracy |
| `.env.example` | Final sync |
| `package.json` | Scripts, dependency versions |
| `scripts/*.js` | Deploy, test, mint, set-platform-fee |
| `contracts/run_tests.ps1` | Windows helper vs WSL rule |
| `next.config.js` | Production headers (if not done in Session 02) |
| `vitest.config.ts` | Test config |
| CI | Absence or presence of `.github/workflows` |

Roll up open findings from `findings/session-*.md`.

## Out of scope (out)

- Deep re-audit of contract or UI (previous sessions)
- New CI implementation unless approved as fix
- Mainnet deploy execution (checklist only)

## Work mode

### Pass 1 — Audit only

1. Run full automated suite and record results.
2. Walk documentation vs code for known inconsistencies.
3. Run or review `scripts/test-factory-shadownet.js` procedure.
4. Compile production exit checklist status.
5. Report to `findings/session-06-report.md`.

### Pass 2 — Fixes (stakeholder-approved only)

Typical: doc updates, `.env.example`, remove dead scripts, add CI workflow, fix `code-structure.md`.

### Pass 3 — Validation (full gate)

```bash
npm run lint
npm run test
npm run build
```

```bash
# WSL — contract tests
npm run contracts:test
```

Optional e2e (requires keys and deployed factory on Shadownet):

```bash
npm run test:factory
```

## Detailed checklist

### Documentation audit

- [ ] `docs/reference/code-structure.md` — update `burn-redeem/` → `campaign-interface/`
- [ ] `docs/reference/burn-redeem-structure.md` — still accurate (reference doc)
- [ ] `docs/reference/environment-variables.md` ↔ `.env.example`
- [ ] `docs/reference/api-routes.md` ↔ actual routes + Session 02 decision
- [ ] `docs/getting-started.md` and `docs/guides/setup.md` — steps work
- [ ] `docs/guides/deploy-shadownet.md` — matches `scripts/deploy-factory.js`
- [ ] README routes table includes `/admin`, `/my-campaigns` if shipped
- [ ] No Portuguese in user-facing docs (except historical notes if any)

### Environment & secrets

- [ ] `.env.example` complete for production deploy
- [ ] All `NEXT_PUBLIC_*` documented
- [ ] Server-only keys documented and not in client bundle
- [ ] Production env checklist written in report (values redacted)

### Scripts (`scripts/`)

| Script | Verify |
|--------|--------|
| `deploy-factory.js` | Key handling, confirmation, outputs address |
| `deploy-fa2-shadownet.js` | Test token deploy |
| `test-factory-shadownet.js` | Full e2e documented |
| `set-platform-fee.js` | Factory address, bounds |
| `compare-fa2-transfer-entrypoints.js` | Dev utility, not prod dependency |
| Mint scripts | Clearly dev/test only |

- [ ] Scripts do not log private keys
- [ ] `contracts:compile:win` documented as non-working on Windows or removed
- [ ] `contracts/run_tests.ps1` aligns with WSL requirement in cursor rules

### Dependencies & tooling

- [x] `eslint-config-next` aligned with Next 16.4
- [ ] `npm audit` — critical/high triaged
- [x] Unused Three.js stack removed (UI animation is Framer Motion and the 2D cable canvas)
- [ ] TypeScript `strict` settings appropriate

### CI / automation (gap analysis)

- [ ] Document whether CI is required for v1
- [ ] If adding CI: lint + test + build on PR (proposal in report)
- [ ] Contract tests in CI need WSL/SmartPy — note constraint

### End-to-end test checklist (manual)

Run on **target production network** (or Shadownet dress rehearsal):

| # | Flow | Pass |
|---|------|------|
| 1 | Deploy factory (or use existing) | ☐ |
| 2 | Set platform fee / community wallet | ☐ |
| 3 | Create campaign via wizard | ☐ |
| 4 | Share `/burn/[id]` link | ☐ |
| 5 | Second wallet: burn tokens | ☐ |
| 6 | Redeem reward | ☐ |
| 7 | Batch redeem (terminal) | ☐ |
| 8 | Creator withdraw after end + grace | ☐ |
| 9 | Admin recover (if applicable) | ☐ |
| 10 | Simulation mode on home (no wallet) | ☐ |
| 11 | Wrong network in wallet — user message | ☐ |
| 12 | Objkt down — RPC fallback behavior | ☐ |

### Production deploy checklist

- [ ] `NEXT_PUBLIC_FACTORY_ADDRESS` set
- [ ] `NEXT_PUBLIC_TEZOS_RPC_URL` set to production RPC
- [ ] No accidental mainnet defaults when targeting testnet (or vice versa)
- [ ] CSP headers active in production build
- [ ] Hosting supports Next.js 16 App Router
- [ ] RPC provider rate limits understood
- [ ] Rollback plan documented (previous factory address, app revert)
- [ ] Monitoring: RPC errors, failed txs (optional for v1)

### Rollup from Sessions 01–05

- [ ] All session reports exist in `findings/`
- [ ] Global blockers table in master README is empty or accepted
- [ ] Every `wontfix` has stakeholder rationale

## Deliverables

1. Report `findings/session-06-report.md` (IDs `S06-001`, …)
2. **Production readiness verdict:** `go` | `no-go` | `go with caveats`
3. Completed E2E table (manual)
4. Doc diff list (files that need updates)
5. Updated master README — all sessions marked done or blocked

## Exit criteria

- [ ] `npm run lint`, `test`, `build` all pass
- [ ] Contract tests pass in WSL
- [ ] Stakeholder sign-off on production readiness verdict
- [ ] Master README exit criteria section fully checked
- [ ] Team agrees on deploy window and network

---

## After this session

If verdict is **go**: tag release, deploy app, smoke-test production URL.

If **no-go**: return to the session that owns the remaining blockers; do not skip Pass 2 fixes.
