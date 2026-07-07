# Dependency triage — 2026-07-07

Scope: follow-up triage for `S02-015` and `S06-007`.

## Baseline and current state

| Check | Result |
|------|--------|
| Baseline (`npm audit` before follow-up) | `49` vulnerabilities (`1 critical`, `13 high`, `26 moderate`, `9 low`) |
| After `npm audit fix` (no `--force`) | `32` vulnerabilities (`4 high`, `16 moderate`, `12 low`) |
| Runtime only (`npm audit --omit=dev`) | `29` vulnerabilities (`1 high`, `16 moderate`, `12 low`) |

## Non-breaking remediation applied

- Ran `npm audit fix` without `--force`.
- Upgraded lockfile and transitive dependencies to latest non-breaking set.
- Project now resolves:
  - `next@14.2.35`
  - `eslint-config-next@14.2.35`
  - `@taquito/signer@21.0.5` (unchanged major)

## Remaining advisory groups (triaged)

| Group | Severity now | Root cause | Why not force-fix now | Decision |
|------|---------------|------------|------------------------|----------|
| Next.js chain (`next`, transitive `postcss`) | high/moderate | Current advisories require upgrade path outside `next@14` support line | `npm audit fix --force` proposes `next@16.x` (major migration risk) | Defer to planned Next major upgrade, keep mitigations active |
| Beacon/Taquito chain (`@stablelib/ed25519`, `elliptic`) | moderate | Wallet/signer dependency graph in Taquito 21 stack | Force fix requires `@taquito/signer@25` and wallet regression pass | Defer to dedicated wallet-stack upgrade milestone |
| Dev-only lint chain (`glob` via eslint plugin) | high (dev scope) | Transitive advisory in eslint tooling | Force fix proposes `eslint-config-next@16.x` + framework major coupling | Accept temporary dev-only risk; upgrade alongside Next major |

## Risk acceptance and owner plan

| Item | Owner | Target |
|------|-------|--------|
| Next.js 16 migration spike (compat, build, RSC/image behavior) | maintainer | 2026-07-31 |
| Taquito/Beacon major upgrade spike (`@taquito/*@25`) | maintainer | 2026-07-31 |
| Re-run `npm audit` after both upgrades and refresh Session 06 verdict | maintainer | 2026-08-05 |

## Current production gate note

- Dependency risk is **triaged** (no longer untriaged).
- Release still requires explicit acceptance of deferred major-upgrade risk until the two upgrade spikes above are completed.
