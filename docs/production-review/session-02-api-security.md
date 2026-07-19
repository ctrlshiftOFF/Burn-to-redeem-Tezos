# Session 02 — API & security

## Objective

Audit API routes, environment variable usage, security headers, and secrets handling. Resolve whether `/api/redeem` is legacy, and eliminate risky production defaults (e.g. silent mainnet RPC).

**Recommended first session** — highest immediate security exposure.

## Scope (in)

| Path | Focus |
|------|-------|
| `src/app/api/redeem/route.ts` | Server-side FA2 transfer, secrets |
| `src/app/api/created/contracts/route.ts` | Objkt proxy |
| `src/app/api/created/tokens/route.ts` | Objkt proxy |
| `src/app/api/wallet/[address]/tokens/route.ts` | Objkt proxy |
| `src/lib/objkt.ts` | Client GraphQL (compare with API patterns) |
| `src/lib/objkt-endpoint.ts` | Mainnet vs Shadownet URL selection |
| `next.config.js` | CSP, security headers, redirects |
| `.env.example` | Completeness, language, unused vars |
| `docs/reference/environment-variables.md` | Accuracy |
| `docs/reference/api-routes.md` | Accuracy |

Also grep the codebase for:

- `process.env.` / `NEXT_PUBLIC_`
- `CREATOR_PRIVATE_KEY`, `CREATOR_ADDRESS`
- Default RPC URLs pointing to mainnet

## Out of scope (out)

- Contract logic (Session 01)
- Wizard and burn UI flows (Sessions 03–04)
- Admin panel (Session 05)
- Implementing rate-limiting infrastructure (note as finding if missing)

## Work mode

### Pass 1 — Audit only

1. Trace every API route: inputs → validation → external calls → response.
2. Confirm whether `/api/redeem` is referenced anywhere in `src/` (likely unused).
3. Compare env vars in `.env.example`, docs, and actual usage.
4. Review CSP and headers for production.
5. Write report to `findings/session-02-report.md`.

### Pass 2 — Fixes (stakeholder-approved only)

Examples: remove or gate `/api/redeem`, add address validation, align `.env.example`, fail fast when required env missing, tighten types, update docs.

### Pass 3 — Validation

```bash
npm run lint
npm run build
```

Manually test API routes (dev server):

```bash
# Examples — use valid Shadownet addresses
curl "http://localhost:3000/api/created/contracts?creator=tz1..."
curl "http://localhost:3000/api/wallet/tz1.../tokens"
```

## Detailed checklist

### `/api/redeem` (priority)

- [ ] Is route used by any client code? (grep `/api/redeem`)
- [ ] If unused: recommend removal or `410 Gone` + doc deprecation
- [ ] If kept: authentication, authorization, campaign/credit verification on-chain
- [ ] `CREATOR_PRIVATE_KEY` never exposed to client
- [ ] No unauthenticated transfer from creator wallet to arbitrary `userAddress`
- [ ] Default RPC `mainnet.smartpy.io` — safe for intended network?
- [ ] Comments in English per project conventions
- [ ] Error responses do not leak stack traces or keys in production

### Objkt proxy routes

- [ ] `creator` / `contract` / `address` query params validated (Tezos address format)
- [ ] Missing params return `400` with clear message
- [ ] Objkt GraphQL errors handled (`json.errors`)
- [ ] `dynamic = 'force-dynamic'` where needed
- [ ] Response mapping: prefer typed interfaces over bare `any`
- [ ] Pagination: Objkt limit 500 — document if collections can exceed
- [ ] Rate limit (120 req/min) — note risk under load; caching strategy if needed
- [ ] No SSRF via user-controlled URLs (routes use fixed Objkt endpoint)

### Environment variables

- [ ] `NEXT_PUBLIC_FACTORY_ADDRESS` — required for production
- [ ] `NEXT_PUBLIC_TEZOS_RPC_URL` — must match target network
- [ ] `NEXT_PUBLIC_OBJKT_GRAPHQL_URL` — optional override documented
- [ ] `CREATOR_PRIVATE_KEY` / `CREATOR_ADDRESS` — only if redeem API kept
- [ ] `NEXT_PUBLIC_PLATFORM_WALLET` in `.env.example` — **verify if used** (admin comes from contract)
- [ ] `.env.example` in English
- [ ] No secrets in `NEXT_PUBLIC_*`
- [ ] `.env` in `.gitignore`

### Mainnet fallback audit

Files to check for `?? 'https://mainnet...'` or similar:

- [ ] `src/app/layout.tsx`
- [ ] `src/context/tezos-context.tsx`
- [ ] `src/app/burn/[campaign_id]/page.tsx`
- [ ] `src/lib/explorer-url.ts`
- [ ] `src/app/api/redeem/route.ts`

Decide: acceptable dev default vs production must-fail.

### `next.config.js`

- [ ] CSP `script-src 'unsafe-inline'` — documented trade-off for Next.js
- [ ] `connect-src https: wss:` — list required domains (RPC, Beacon, Objkt)
- [ ] Security headers only when `NODE_ENV === 'production'`
- [ ] `images.remotePatterns` covers all media hosts used in prod
- [ ] Legacy redirect `/minhas-campanhas` → `/my-campaigns` still intended

### Dependency / config hygiene

- [ ] `eslint-config-next` version aligned with `next` (currently 13 vs 14)
- [ ] Run `npm audit` — note high/critical issues

## Known signals (from initial scan)

| Signal | Severity | Action |
|--------|----------|--------|
| `/api/redeem` not referenced in frontend | major | Remove or secure |
| Portuguese comments in `redeem/route.ts` | nit | Translate |
| `.env.example` in Portuguese | minor | English + sync vars |
| `NEXT_PUBLIC_PLATFORM_WALLET` unused | minor | Remove or implement |
| Widespread `any` in API mappers | minor | Type GraphQL responses |

## Deliverables

1. Report `findings/session-02-report.md` (IDs `S02-001`, …)
2. Decision record: **keep / remove / secure** `/api/redeem`
3. Env var matrix: documented ↔ used ↔ required for prod
4. List of approved fixes applied in Pass 2

## Exit criteria

- [ ] Stakeholder approved report and `/api/redeem` decision
- [ ] No open **blocker** on secrets or unauthenticated transfers
- [ ] `npm run build` passes
- [ ] Master README status + global blockers table updated
