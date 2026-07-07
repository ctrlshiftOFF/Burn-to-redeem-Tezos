# Session 02 — Report

**Date:** 2026-07-07  
**Pass:** 1 (audit)  
**Reviewer:** agent  
**Branch:** `chore/production-review`

## Summary

Session 02 audited API routes, environment variables, security headers, and dependency hygiene. The highest-risk finding is **`POST /api/redeem`**: a server-side FA2 transfer endpoint that is **not used by the app** but remains deployed and can drain the creator wallet if `CREATOR_PRIVATE_KEY` is set in production. Objkt proxy routes are also **unused by the frontend** (the app calls `src/lib/objkt.ts` directly from the browser); they remain public with no address validation or rate limiting. Mainnet RPC defaults appear in several client files when `NEXT_PUBLIC_TEZOS_RPC_URL` is unset. Build passes; ESLint is not configured (interactive setup never completed).

## Decision record: `/api/redeem`

| Option | Recommendation |
|--------|----------------|
| **Remove** | **Recommended** — redeem is fully on-chain via Factory; no client references this route |
| Secure | Only if a future server-mediated flow is required (auth + on-chain credit check) |
| Keep as-is | **Not acceptable for production** if `CREATOR_PRIVATE_KEY` is present |

## Environment variable matrix

| Variable | `.env.example` | `environment-variables.md` | Code usage | Prod required |
|----------|----------------|------------------------------|------------|---------------|
| `NEXT_PUBLIC_FACTORY_ADDRESS` | Yes | Yes | `factory.ts`, pages | Yes (on-chain) |
| `NEXT_PUBLIC_TEZOS_RPC_URL` | Yes | Yes | layout, context, APIs | Yes |
| `NEXT_PUBLIC_OBJKT_GRAPHQL_URL` | No | No | `objkt-endpoint.ts` | Optional |
| `NEXT_PUBLIC_PLATFORM_WALLET` | Yes | **No** | **Unused** | No — admin from chain |
| `TEZOS_RPC_URL` | Yes | Yes (backend) | scripts, `/api/redeem` | Scripts / redeem API only |
| `DEPLOYER_PRIVATE_KEY` | Yes | Yes | scripts | Deploy only |
| `COMMUNITY_WALLET` | Yes | **No** | deploy docs / on-chain | Deploy-time note |
| `CREATOR_PRIVATE_KEY` | **No** | Yes | `/api/redeem` only | Only if redeem API kept |
| `CREATOR_ADDRESS` | **No** | Yes | `/api/redeem` only | Only if redeem API kept |
| `FACTORY_ADDRESS` | No | Yes | scripts alias | Scripts |
| `FA2_TOKEN_ADDRESS` | No | Yes | test script | Test only |

## Findings

| ID | Severity | File | Summary | Status |
|----|----------|------|---------|--------|
| S02-001 | **blocker** | `src/app/api/redeem/route.ts` | Unauthenticated POST transfers 1 FA2 edition from `CREATOR_ADDRESS` to arbitrary `userAddress` when `CREATOR_PRIVATE_KEY` is set. No campaign/credit verification. | open |
| S02-002 | major | `src/app/api/redeem/route.ts` | Route is **dead code** — zero references in `src/`; redeem flow uses Factory on-chain. Still built and listed in route manifest. | open |
| S02-003 | major | `src/app/layout.tsx`, `tezos-context.tsx`, `burn/[campaign_id]/page.tsx`, `explorer-url.ts`, `api/redeem/route.ts` | Silent **mainnet** RPC fallback when `NEXT_PUBLIC_TEZOS_RPC_URL` / `TEZOS_RPC_URL` unset — risky for Shadownet/testnet deploys. | open |
| S02-004 | major | `src/app/api/**` | Objkt proxy routes exposed publicly with **no Tezos address validation**, no rate limiting, no caching. Abuse can exhaust Objkt 120 req/min quota. | open |
| S02-005 | major | `src/app/api/created/tokens/route.ts` | Docs claim burned tokens excluded (`api-routes.md`); route returns all tokens and does **not** filter by burn address / `availableEditions` (unlike `objkt.ts`). | open |
| S02-006 | minor | `src/app/api/created/contracts/route.ts`, `tokens/route.ts`, `wallet/.../route.ts` | Widespread `any` in GraphQL response mappers; no shared types with `objkt.ts`. | open |
| S02-007 | minor | `src/app/api/created/contracts/route.ts`, `tokens/route.ts` | Error responses return `err.message` to client (potential info leak); wallet route correctly uses generic message. | open |
| S02-008 | minor | `src/app/api/redeem/route.ts` | Portuguese comments; missing `export const dynamic = 'force-dynamic'` (other API routes have it). | open |
| S02-009 | minor | `src/app/api/redeem/route.ts` | Does not validate `CREATOR_ADDRESS` before send; `from_` can be `undefined`. | open |
| S02-010 | minor | `.env.example` | Comments in **Portuguese**; documents `NEXT_PUBLIC_PLATFORM_WALLET` (unused); omits `CREATOR_*` vars referenced in docs. | open |
| S02-011 | minor | `docs/reference/environment-variables.md` | Missing `NEXT_PUBLIC_OBJKT_GRAPHQL_URL`, `COMMUNITY_WALLET`; documents redeem API vars for a likely-legacy route. | open |
| S02-012 | minor | `docs/guides/setup.md`, `api-routes.md` | Setup/docs still describe `/api/redeem` as active backend path. | open |
| S02-013 | minor | `src/app/api/**` vs `src/lib/objkt.ts` | **Duplicate data layer**: app uses client-side GraphQL; API routes unused by UI — maintenance burden and doc drift. | open |
| S02-014 | minor | `package.json` | `eslint-config-next` ^13.5.2 vs `next` ^14; `npm run lint` triggers interactive ESLint setup (no `.eslintrc`). | open |
| S02-015 | minor | `npm audit` | Moderate advisories in `@stablelib/ed25519` via `@airgap/beacon-sdk` / `@taquito/*`; fix requires major version bumps. | open |
| S02-016 | nit | `next.config.js` | Portuguese comment on webpack unload stub. | open |
| S02-017 | nit | `next.config.js` | CSP `connect-src https: wss:` is very broad (acceptable for wallet/RPC but worth documenting required domains). | open |

### Checklist notes (Pass 1)

| Item | Result |
|------|--------|
| `/api/redeem` used by client? | **No** — grep `src/` clean |
| Secrets in `NEXT_PUBLIC_*`? | **No** |
| `.env` in `.gitignore`? | **Yes** |
| SSRF via user URLs? | **No** — fixed Objkt endpoints |
| `dynamic = 'force-dynamic'` on Objkt routes? | **Yes** |
| Security headers in production? | **Yes** — CSP, X-Frame-Options, etc. |
| Pagination 500 limit documented? | Partially in `api-routes.md` |

## Evidence

### S02-001 / S02-002 — `/api/redeem`

```17:44:src/app/api/redeem/route.ts
export async function POST(request: NextRequest) {
  try {
    const { redeemContract, userAddress, tokenId } = await request.json();
    // ...
    const op = await contract.methods.transfer([
      {
        from_: process.env.CREATOR_ADDRESS,
        txs: [{ to_: userAddress, token_id: Number(tokenId), amount: 1 }],
      },
    ]).send();
```

No authentication, no Factory `get_redeem_credits` check. Redeem in the app uses `factory.ts` → wallet-signed `redeem` entrypoint.

### S02-003 — Mainnet defaults

```12:13:src/app/layout.tsx
const tezosRpcUrl =
  process.env.NEXT_PUBLIC_TEZOS_RPC_URL ?? 'https://mainnet.api.tez.ie'
```

```6:6:src/app/api/redeem/route.ts
const tezos = new TezosToolkit(process.env.TEZOS_RPC_URL || 'https://mainnet.smartpy.io');
```

### S02-005 — API vs `objkt.ts` burn filter

`fetchCollectionTokens` in `objkt.ts` filters `availableEditions > 0` using burn-address holders. `api/created/tokens/route.ts` returns raw tokens with all holders — no burn filter.

## Recommended Pass 2 fixes (awaiting human approval)

| Priority | IDs | Action |
|----------|-----|--------|
| P0 | S02-001, S02-002 | **Delete** `src/app/api/redeem/route.ts`; remove `CREATOR_*` from docs or mark deprecated |
| P1 | S02-003 | Production guard: require `NEXT_PUBLIC_TEZOS_RPC_URL` at build or runtime warning/fail for factory routes |
| P1 | S02-004 | Add `isValidTezosAddress()` validation on API params; consider removing unused API routes or documenting as public API |
| P2 | S02-005, S02-013 | Align or remove duplicate API routes; share logic with `objkt.ts` |
| P2 | S02-010, S02-011, S02-012 | Sync `.env.example` and docs (English) |
| P3 | S02-006–S02-009, S02-014–S02-017 | Types, ESLint config, audit triage |

## Commands run

| Command | Result |
|---------|--------|
| `npm run build` | **pass** |
| `npm run lint` | **fail** — no ESLint config; interactive prompt |
| `npm run test` | not run (out of scope for Pass 1 API audit) |
| `npm audit` | moderate issues in beacon/taquito dependency tree |
| `grep /api/redeem` in `src/` | **no matches** |
| `grep api/created` in `src/` | **no matches** — UI uses `objkt.ts` |

## Human sign-off

- [ ] Report reviewed
- [ ] `/api/redeem` decision approved: remove / secure / keep
- [ ] Approved fix IDs for Pass 2: ___
- [ ] Ready for next session
