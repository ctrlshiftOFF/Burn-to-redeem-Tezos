# Shareable schemas and links

This document describes how **one shareable link per schema** works and how the system can support **multiple burn/redeem pages** at once. It includes architecture options (with or without a database) and criteria for choosing an approach.

> **Project decision (2026-07):** This product uses the **Factory + on-chain campaign** model.  
> - **Today:** shareable link = `/burn/[campaign_id]` (ADR-001).  
> - **Next:** on-chain `name` / `slug` → `/burn/{slug}` ([campaign-name-slug.md](../updates/campaign-name-slug.md), ADR-002).  
> - **Option 2 (database / Supabase for slug mapping) is rejected** for this project — do not implement it. See [decisions.md](decisions.md).

---

## 1. Goal

- When the user **creates a schema**, a **link** should be generated that they can share.
- Anyone who opens that link reaches the burn/redeem interface **for that schema** and can burn (and redeem) if they want.
- The system must support **multiple “pages”** of burn/redeem in parallel (one link per schema, many schemas at once).

---

## 2. How it works (concept)

### One link per schema

- When **creating a schema**, the system persists the data (name, contract, tokens, limits, metadata, etc.) and gets a **unique identifier** (e.g. `schemaId` or `slug`).
- The **shareable link** uses that identifier in the URL, e.g.:
  - `https://your-domain.vercel.app/burn/abc123`
  - or `https://your-domain.vercel.app/schema/my-event-2025`

### When someone opens the link

1. They open the link → land on a **dynamic route** (e.g. `/burn/[schemaId]`).
2. The page: reads `schemaId` (or slug) from the URL, asks the backend (or another resource) for the schema with that id, receives the config (contract, burnable tokens, reward, etc.), and renders the **same burn/redeem interface** already in the app, but **loaded with that schema’s data**.

So: the same burn/redeem UI is **reused**; only **which schema** is loaded changes (defined by the URL).

### Multiple pages at once

- **Each URL is a different “page”:** `/burn/schema-a` is schema A, `/burn/schema-b` is schema B.
- You do not need a single “global” burn/redeem page; each tab or share is independent.
- The system supports as many “pages” as there are schemas; no conflict. The dynamic route `/burn/[schemaId]` and loading the schema by id handle this.

---

## 3. Where to store the schema? Do I need a database?

**You are not required to have a database.** It depends on where you want to persist the schema and how you want the link to work. Three main options:

### Option 1: On-chain only (no DB)

- The “schema” is the **contract itself** on Tezos (the contract address).
- The link is something like: **`/burn/[contractAddress]`**.
- The app reads the contract’s configuration (and metadata or indexer if available).
- **Pros:** No server or DB; more decentralised. **Cons:** Each “schema” is a deployed contract; creating a schema = deploying a contract (or using a factory). The shareable link is the contract address (less friendly).

### Option 2: Database (your backend) — **rejected for this project**

- When the user “creates a schema”, you store the data in a **database** and generate an **id** (e.g. `abc123`).
- The link is: **`/burn/abc123`** (or a readable slug).
- The page `/burn/abc123` calls your backend (“give me the schema with id abc123”) and shows the interface with that data.
- **Pros:** Short, readable links; you can change data without touching the contract; history, “my schemas” list, analytics. **Cons:** You need a server + DB (e.g. Vercel + Postgres, Supabase).
- **This project:** Rejected (ADR-001 / ADR-002). Friendly URLs come from **on-chain slug**, not a `campaigns` table.

### Option 3: Hybrid (no DB, shareable storage)

- Store the schema in a **JSON file** (or similar) and publish it at a stable URL, e.g. **IPFS** (id = file hash) or **GitHub Gist**.
- The link would be: **`/burn?url=...`** or **`/burn/[ipfsHash]`**.
- **Pros:** No DB; can be free. **Cons:** Less pretty links; less control and fewer features than with a DB.

---

## 4. Which path to choose?

| Goal | Recommended path |
|------|-------------------|
| **This project (chosen)** | **Factory on-chain** (§5) + numeric `/burn/[campaign_id]` now; on-chain slug next. |
| **Simplest, no server/DB** | **Option 1** (on-chain only) or **Option 3** (IPFS/Gist). |
| **Nice links via off-chain DB** | **Option 2** — **rejected** here; use ADR-002 instead. |

**Short answer for this repo:** No product DB. Campaign truth and (soon) slug resolution live on the Factory.

---

## 5. Factory vs one contract per schema

| Model | What it is | Typical link |
|-------|------------|--------------|
| **One contract per schema** | Each campaign = one deployed contract. | `/burn/KT1ContractA`, `/burn/KT1ContractB` |
| **Factory** | A **single** deployed contract that holds **many** campaigns in its storage. Creating a new campaign = calling a factory entrypoint, not deploying a new contract. | `/burn/[campaign_id]` (factory address from env; id in URL) |

**Factory in short:** One contract that “creates” and manages many campaigns **inside** it. One address (`KT1Factory`); what changes is the **campaign id** (1, 2, 3…). The app asks the factory: “give me campaign 2’s data” and the factory returns that campaign’s config.

This project uses the **Factory** model: shareable link is **`/burn/[campaign_id]`**; source of truth is the chain (factory + campaign_id).

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
