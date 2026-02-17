# API routes (Route Handlers)

All routes live under `src/app/api/`. They use the **public objkt.com API (v3, GraphQL)** for collection and token data.

## Data source: objkt.com

- **GraphQL endpoint:** `https://data.objkt.com/v3/graphql`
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
| GET | `/api/created/tokens?contract=<addr>` | Tokens of a collection (objkt); excludes 100% burned tokens. |
| POST | `/api/redeem` | Body: `{ redeemContract, userAddress, tokenId }`. FA2 transfer from creator to user (Taquito). |
| GET | `/api/wallet/[address]/tokens` | Tokens (NFTs) held by the address. On networks where TzKT returns empty lists (e.g. Shadownet), the app uses **RPC fallback** (`src/lib/fa2-rpc.ts`, `src/lib/tzkt.ts`) to get FA2 contract balances. |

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

## Environment variables (backend)

| Variable | Use |
|----------|-----|
| `CREATOR_PRIVATE_KEY` | Signer (InMemorySigner) for the redeem API. |
| `CREATOR_ADDRESS` | “From” address in redeem transfers. |
| `TEZOS_RPC_URL` | (Optional) Tezos RPC; default used for redeem. |

## Dynamic behaviour

- API routes that depend on params/request export `dynamic = 'force-dynamic'`.
- Redeem uses Taquito + InMemorySigner on the server; without `CREATOR_PRIVATE_KEY` redeem fails.

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
