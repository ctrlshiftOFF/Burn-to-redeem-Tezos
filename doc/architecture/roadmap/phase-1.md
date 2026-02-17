# Roadmap Phase 1: MVP on-chain

This document details the **Phase 1** tasks from the [Implementation roadmap](implementation.md): goal, order of execution, deliverables and completion criteria. This is the current phase.

**Phase 1 goal:** Prove the core works without a DB — factory on testnet, create campaign via UI, share link `/burn/[campaign_id]`, and users can burn and redeem.

---

## Current project state (reference)

- **Factory:** Contract implemented (SmartPy), tested and **deployed on Shadownet**. Address: `KT1WcjAZmLhNqFp68QHApH71uTXir1XHXRCL`. Explorer: https://shadownet.tzkt.io/KT1WcjAZmLhNqFp68QHApH71uTXir1XHXRCL
- **App:** Configurable via `NEXT_PUBLIC_FACTORY_ADDRESS` and `NEXT_PUBLIC_TEZOS_RPC_URL` (see [Setup](../../guides/setup.md)).
- **Home** (`/`): `BurnRedeemInterface` — simulation (localStorage) or Tezos context (mock); real on-chain flow on `/burn/[campaign_id]`.
- **Create** (`/create`): Wizard that calls Factory **create_and_deposit** (fee via `get_platform_fee`); “Simulate” option saves to localStorage.
- **Route `/burn/[campaign_id]`:** Page that loads campaign from the Factory, lists burnable tokens (TzKT or RPC fallback), calls **factory.burn** and **factory.redeem**.
- **Context:** `TezosProvider` with `rpcUrl` and factory address; no “factory” or “campaign_id” notion in the UI flow.

---

## Task overview (suggested order)

| # | Block | Tasks | Deliverable |
|---|--------|--------|-------------|
| 1 | **Contract** | Specify factory storage and entrypoints; implement and test | Factory contract (SmartPy/LIGO) ready to deploy |
| 2 | **Deploy** | Deploy factory on testnet; configure app to use factory + testnet | Factory deployed; address in env |
| 3 | **Routing** | Dynamic route `/burn/[campaign_id]`; page reads campaign from factory | Opening `/burn/1` loads campaign 1 data from chain |
| 4 | **UI Burn/Redeem** | BurnRedeemInterface fed by factory + campaign_id (instead of fixed contract) | Burn/redeem for a specific campaign works |
| 5 | **UI Create campaign** | “Create campaign” form calls factory and shows link with campaign_id | Create campaign → see link → share |

---

## 1. Contract: Factory

**Goal:** Have a contract that stores N campaigns and exposes `create_and_deposit` and (at minimum) the logic or bridge for burn/redeem per `campaign_id`.

- **Storage (minimum):** `campaigns` map, `next_campaign_id`; optional for Phase 1: `platform_fee`, `platform_wallet`.
- **Entrypoints (implemented):** `create_and_deposit(params)`, `burn(campaign_id, token_id)`, `redeem(campaign_id)`.
- **Views:** `get_campaign(campaign_id)` for the app to read without a tx.

**Completion criterion:** Contract compiles, tests pass, minimal documentation available; testnet chosen (recommended: Shadownet).

---

## 2. Deploy factory on testnet

**Goal:** Factory deployed on a Tezos testnet (recommended: Shadownet); app configurable to use that address and testnet RPC.

**Completion criterion:** Factory deployed; app connects to testnet and can read from the factory (e.g. call view `get_campaign` or read storage).

---

## 3. Routing: `/burn/[campaign_id]`

**Goal:** Dynamic route that receives `campaign_id` and shows a burn/redeem page for that campaign.

- Create `src/app/burn/[campaign_id]/page.tsx` (App Router).
- Page gets `campaign_id` (string) from params; validate (e.g. natural number).
- Use Taquito to call factory `get_campaign(campaign_id)`; handle loading, 404, RPC error.

**Completion criterion:** Opening `/burn/1` (or other existing id) loads campaign 1 from the factory and shows the UI; non-existent or invalid id shows error/404.

---

## 4. UI Burn/Redeem per campaign

**Goal:** Burn/redeem component works with “factory + campaign_id” instead of a single fixed `nftContractAddress`.

- Page `/burn/[campaign_id]` gets campaign data (burn contract(s), reward, limits).
- Pass data to BurnRedeemInterface (or context) as “active contract/campaign”.
- **Burn:** call factory `burn(campaign_id, token_id)`; **Redeem:** call factory `redeem(campaign_id)`.

**Completion criterion:** On `/burn/[campaign_id]`, a user with wallet connected can see burnable tokens, choose one, burn and redeem; transactions succeed on testnet.

---

## 5. UI Create campaign

**Goal:** On Create, user fills campaign parameters and submits; app calls factory `create_and_deposit`; after confirmation, show shareable link `/burn/[campaign_id]`.

- Form with fields required by `create_and_deposit` (burn contract/tokens, reward token, limits, dates).
- On submit: build params, call factory `create_and_deposit` (user signs with wallet).
- After tx confirmation: get new `campaign_id` (from event/return or storage: e.g. `next_campaign_id - 1`).
- Show success and **shareable link:** `https://<your-domain>/burn/<campaign_id>`.

**Completion criterion:** User creates campaign from form; receives link with `campaign_id`; opening that link loads the burn/redeem page and the campaign is operational.

---

## Phase 1 deliverables summary

| Deliverable | Description |
|-------------|-------------|
| **Factory contract** | Contract with `create_and_deposit`, get_campaign (view/storage), burn/redeem per campaign_id; tested. |
| **Factory deployed** | Address on testnet; app configured with env (factory address + RPC). |
| **Route `/burn/[campaign_id]`** | Page that reads campaign from factory and shows burn/redeem UI. |
| **Burn/redeem per campaign** | Listing, burn and redeem work for a campaign chosen by URL. |
| **Create campaign on Create** | Form calls factory; user sees link `/burn/[campaign_id]` after success. |

---

## Phase 1 completion checklist

- [x] Factory implemented and tested (storage, create_and_deposit, get_campaign, burn/redeem).
- [x] Factory deployed on testnet; address in `NEXT_PUBLIC_FACTORY_ADDRESS` (or equivalent).
- [x] App configured to use testnet RPC and factory address (env vars documented).
- [x] Route `src/app/burn/[campaign_id]/page.tsx` exists and loads campaign data from factory.
- [x] On `/burn/[campaign_id]`, burn and redeem work for that campaign.
- [x] On `/create`, “Create campaign” calls factory and, on success, shows link `/burn/[campaign_id]`.
- [x] Full flow verified: create campaign → copy link → open in another session/anon → burn and redeem.

When all items are done, Phase 1 is complete and you can move to Phase 2 (UX layer with Supabase and slugs).

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
