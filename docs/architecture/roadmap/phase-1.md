# Roadmap Phase 1: MVP on-chain (Horizon A1 — done)

This document records **Horizon A1** (historically “Phase 1”): prove the core works without a DB — factory on testnet, create campaign via UI, share link `/burn/[campaign_id]`, burn and redeem.

**Status:** Complete. Next product work is not “Phase 2 Supabase”; see [implementation.md](implementation.md) Horizons A2–A6 and [campaign-name-slug.md](../../updates/campaign-name-slug.md) for friendly URLs.

---

## Current project state (reference)

- **Factory:** Contract implemented (SmartPy), tested and **deployed on Shadownet**. Address: `KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW` (2026-07-28; AR-1/AR-2 + ADR-007). Explorer: https://shadownet.tzkt.io/KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW
- **App:** Configurable via `NEXT_PUBLIC_FACTORY_ADDRESS` and `NEXT_PUBLIC_TEZOS_RPC_URL` (see [Setup](../../guides/setup.md)).
- **Home** (`/`): `CampaignInterface` in landing/attract mode (no campaign) — simulation mode removed (ADR-006).
- **Create** (`/create`): Wizard that calls Factory **create_and_deposit** (fee via `get_platform_fee`); draft preview at `/create/preview`.
- **Route `/burn/[campaign_id]`:** Loads campaign from the Factory (slug or numeric id), lists burnable tokens (Objkt/TzKT or RPC fallback), **selection grid + confirm carousel** burn UI, calls **factory.burn_batch** and **factory.redeem**.
- **Creator list:** `/campaigns` (canonical); `/my-campaigns` redirects (ADR-005).

---

## Task overview (completed)

| # | Block | Tasks | Deliverable |
|---|--------|--------|-------------|
| 1 | **Contract** | Specify factory storage and entrypoints; implement and test | Factory contract ready to deploy |
| 2 | **Deploy** | Deploy factory on testnet; configure app | Factory deployed; address in env |
| 3 | **Routing** | Dynamic route `/burn/[campaign_id]` | Opening `/burn/1` loads campaign from chain |
| 4 | **UI Burn/Redeem** | `CampaignInterface` fed by factory + campaign_id | Burn/redeem for a specific campaign works |
| 5 | **UI Create campaign** | Wizard calls factory and shows link with campaign_id | Create → share link |

---

## 1. Contract: Factory

**Goal:** Contract that stores N campaigns and exposes `create_and_deposit` and burn/redeem per `campaign_id`.

- **Storage (minimum):** `campaigns` map, `next_campaign_id`; also `platform_fee`, `platform_wallet`, fee splits, etc.
- **Entrypoints:** `create_and_deposit(params)`, `burn_batch(params)`, `redeem(campaign_id, quantity)`.
- **Views:** `get_campaign(campaign_id)`, `get_redeem_credits`, `get_platform_fee`, `get_next_campaign_id`.

**Completion criterion:** Contract compiles, tests pass; testnet = Shadownet.

---

## 2. Deploy factory on testnet

**Completion criterion:** Factory deployed; app connects to testnet and can read from the factory.

---

## 3. Routing: `/burn/[campaign_id]`

- `src/app/burn/[campaign_id]/page.tsx` (App Router).
- Validate `campaign_id`; call factory `get_campaign`; handle loading, 404, RPC error.

**Completion criterion:** Opening `/burn/1` loads campaign UI; invalid id shows error/404.

---

## 4. UI Burn/Redeem per campaign

- Pass campaign data into `CampaignInterface`.
- **Burn:** `factory.burn_batch`; **Redeem:** `factory.redeem` with quantity and redeem fee.

**Completion criterion:** Connected user can burn and redeem on testnet.

---

## 5. UI Create campaign

- Wizard builds `create_and_deposit` params; user signs; shareable link `/burn/[campaign_id]`.

**Completion criterion:** Create → link → burn/redeem works end-to-end.

---

## Phase 1 deliverables summary

| Deliverable | Description |
|-------------|-------------|
| **Factory contract** | `create_and_deposit`, views, burn/redeem per campaign_id; tested. |
| **Factory deployed** | Address on testnet; env documented. |
| **Route `/burn/[campaign_id]`** | Reads campaign from factory; shows burn/redeem UI. |
| **Create campaign** | Wizard → Factory → share link. |

---

## Phase 1 completion checklist

- [x] Factory implemented and tested.
- [x] Factory deployed on testnet; address in `NEXT_PUBLIC_FACTORY_ADDRESS`.
- [x] App configured for testnet RPC and factory (env documented).
- [x] Route `src/app/burn/[campaign_id]/page.tsx` loads campaign from factory.
- [x] Burn and redeem work on `/burn/[campaign_id]`.
- [x] `/create` wizard calls factory and shows `/burn/[campaign_id]` on success.
- [x] Full flow verified on testnet.

---

## What comes next (not Supabase)

Phase 1 / Horizon **A1** is complete. Do **not** move to a Supabase UX layer.

**v1 production scope and build order:** [v1-production-scope.md](../../updates/v1-production-scope.md) (B4 → A5 → A3).

| Next | Spec |
|------|------|
| Mobile shell (v1) | [mobile-strategy.md](../../updates/mobile-strategy.md) (A5) — layout **done** 2026-11-25; device review and mobile `non_existing_contract` still open |
| Session 06 release gate | [implementation.md](implementation.md) A3 |
| Campaign revenue analytics | [campaign-revenue-analytics.md](../../updates/campaign-revenue-analytics.md) (B4) — **done** (app) |
| Decisions | [decisions.md](../decisions.md) |

---

*Burn-to-Redeem Tezos documentation · 2026-11-25*
