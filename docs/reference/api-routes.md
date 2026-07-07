# API routes (Route Handlers)

All routes live under `src/app/api/`. They use the **public Objkt GraphQL API (v3)**; the URL is chosen by `getObjktGraphqlUrl` from `NEXT_PUBLIC_TEZOS_RPC_URL` (mainnet vs Shadownet) or optional `NEXT_PUBLIC_OBJKT_GRAPHQL_URL`.

## Data source: objkt.com

- **GraphQL endpoints:** Mainnet `https://data.objkt.com/v3/graphql`; Shadownet `https://data.shadownet.objkt.com/v3/graphql` (see `src/lib/objkt-endpoint.ts`).
- **Documentation:** [https://data.objkt.com/docs/](https://data.objkt.com/docs/)
- **Explorer:** [https://data.objkt.com/explore/](https://data.objkt.com/explore/)
- **Limits:** 120 req/min, max 500 results per query (paginate by pk/id)

### Entities used

| Entity | Use in the project |
|--------|---------------------|
| `fa` | Collections (FA2): contract, name, logo, items, editions, creator_address |
| `token` | Tokens: token_id, name, thumbnail_uri, supply, creators (creator_address) |
| `token_creator` | Collections where the address is token creator (collaborations) |
| `token_holder` | Tokens held by address with quantity > 0 |
| Burn address | `tz1burnburnburnburnburnburnburjAYjjX` — holders to compute editions in circulation |

## Routes

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/created/contracts?creator=<address>` | Collections (FA2) created by the address (objkt). |
| GET | `/api/created/tokens?contract=<addr>` | Tokens of a collection (objkt); excludes 100% burned tokens and returns `availableEditions`. |
| GET | `/api/wallet/[address]/tokens` | Tokens (NFTs) held by the address via Objkt GraphQL (`getObjktGraphqlUrl`). Client-side burn flows may still use **RPC fallback** (`src/lib/fa2-rpc.ts`) when Objkt returns no balances for the wallet. |

## Client-side: `src/lib/objkt.ts`

The `/create` form uses the GraphQL client in `src/lib/objkt.ts` directly:

| Function | Description |
|----------|-------------|
| `fetchCreatedCollections(address)` | Collections where `fa.creator_address = address`. |
| `fetchCreatorCollections(address)` | Collections where the address appears in `token_creator` (co-creator). |
| `fetchAllUserCollections(address)` | Merge of the two above (deduplicated by contract). |
| `fetchCollectionTokens(contract)` | Tokens of the collection; includes `creators { creator_address }` and burn-address holders; excludes tokens with 0 editions in circulation. |
| `fetchHeldTokens(address)` | Tokens held by the address with quantity > 0. |
| `ipfsToHttp(uri)`, `pickImageUri(token)` | Helpers for image URIs. |

Exported types: `ObjktCollection`, `ObjktToken` (with `creatorAddresses`, `availableEditions`), `ObjktHeldToken`.

## Simulation (no API)

The **simulation** flow (Create → Home) does not use these APIs for the scheme: `SimulationScheme` is built on the client and stored in **localStorage** (`src/lib/simulation-scheme.ts`). The home reads the scheme on load and displays the tokens (real images already in the scheme).

## Environment variables

| Variable | Use |
|----------|-----|
| `NEXT_PUBLIC_TEZOS_RPC_URL` | Selects mainnet vs Shadownet Objkt endpoint via `getObjktGraphqlUrl`. |
| `NEXT_PUBLIC_OBJKT_GRAPHQL_URL` | Optional explicit override for Objkt GraphQL endpoint. |

## Dynamic behaviour

- API routes that depend on params/request export `dynamic = 'force-dynamic'`.
- API params are validated as Tezos addresses (`tz1`/`tz2`/`tz3`/`tz4`/`KT1`) before calling Objkt.
- Lightweight per-IP rate limit is applied on Objkt proxy routes (30 req/min per route).
- Successful responses use short in-memory cache (15s) with `Cache-Control` and `X-Cache` headers.

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
