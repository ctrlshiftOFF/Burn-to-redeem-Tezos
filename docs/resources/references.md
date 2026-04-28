# External references

Useful links for development and testing in the Tezos ecosystem.

## Official Tezos documentation (smart contracts, FA2)

- **Tezos Docs (GitLab)** — Official documentation: smart contracts, entrypoints, storage, views, deploying, languages.  
  https://gitlab.com/tezos/docs/-/tree/main/docs

- **FA2 tokens (TZIP-12)** — Tezos token standard: `transfer`, `balance_of`, `update_operators`; see TZIP-12 for errors and details.  
  https://docs.tezos.com/architecture/tokens/FA2  
  https://gitlab.com/tezos/tzip/-/blob/master/proposals/tzip-12/tzip-12.md

- **Smart contracts (GitLab)** — Contracts section: entrypoints, storage, views, deploying.  
  https://gitlab.com/tezos/docs/-/tree/main/docs/smart-contracts

## Testnets and development

- **Testing on testnets** — Official Tezos documentation on test networks (Shadownet, Weeklynet, faucets, RPCs).  
  https://docs.tezos.com/developing/testnets  

  Quick summary:
  - **Shadownet:** primary long-term testnet, pre-production environment (used in this project).
  - **Ghostnet (legacy):** deprecated — infrastructure is being wound down. **Do not start new work on Ghostnet;** migrate to **Shadownet**. See [deprecated networks](https://teztnets.com/) on Teztnets and the official testnets doc above.
  - **Shadownet TzKT (explorer):** https://shadownet.tzkt.io/ — inspect contracts and operations.
  - **Teztnets** (current details, faucets, nodes): https://teztnets.com/
  - **Project deploy on Shadownet:** [docs/guides/deploy-shadownet.md](../guides/deploy-shadownet.md). Reference factory: [KT1WcjAZmLhNqFp68QHApH71uTXir1XHXRCL](https://shadownet.tzkt.io/KT1WcjAZmLhNqFp68QHApH71uTXir1XHXRCL). TzKT API Shadownet: https://api.shadownet.tzkt.io/

## APIs and indexers

- **objkt.com API v3 — Mainnet** (GraphQL) — Collections and tokens indexed on mainnet.  
  https://data.objkt.com/docs/  
  Explorer: https://data.objkt.com/explore/

- **objkt.com API v3 — Shadownet** (GraphQL) — Same schema family as mainnet, endpoint scoped to the Shadownet indexer (test NFT metadata and marketplace views).  
  Endpoint: `https://data.shadownet.objkt.com/v3/graphql`  
  Docs / explorer: https://data.shadownet.objkt.com/docs/ · https://data.shadownet.objkt.com/explore/  
  **Note:** Some Objkt documentation pages still mention “ghostnet” in prose; Ghostnet is deprecated — use **Shadownet** RPC and this **shadownet.objkt.com** host for current testnet data.

- **TzKT API** — Balances and operations; on Shadownet: https://api.shadownet.tzkt.io/ (sometimes returns empty balances → project uses RPC fallback).  
  https://api.tzkt.io/

## Project documentation

- [Project root README](../../README.md)
- [Setup and execution](../guides/setup.md)
- [Home page structure](../reference/home-page.md)

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-28*
