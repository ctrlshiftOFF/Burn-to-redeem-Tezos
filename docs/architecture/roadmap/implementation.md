# Implementation roadmap

This document describes the implementation plan in three phases (MVP on-chain → UX with DB → Analytics) and contract monetization options (fixed fee on create vs percentage per burn).

---

## Overview

| Phase | Focus | DB | Links | Goal |
|-------|--------|-----|-------|------|
| **1** | Factory + basic UI | No | `/burn/[campaign_id]` | Prove core works |
| **2** | UX layer | Yes (Supabase) | `/burn/[slug]` | Nice shareable links |
| **3** | Analytics and features | Yes | — | Full product |

---

## Phase 1: MVP on-chain

**Goal:** Prove the core works without a database.

- **Develop Factory contract**  
  Contract that allows creating campaigns (burn/redeem) via entrypoint; each campaign identified by `campaign_id` in the factory storage.

- **Deploy the factory on testnet**  
  Single factory deploy; users create campaigns by calling the factory (they pay the tx, not a new deploy).

- **Basic UI**
  - Form to **create campaign** (parameters sent to the factory).
  - Existing **burn/redeem** interface fed by campaign data read from the chain (factory + `campaign_id`).

- **Links:** `/burn/[campaign_id]`  
  The app reads `campaign_id` from the URL, queries the factory on-chain and shows the page for that campaign. No DB: source of truth is the contract.

**Deliverable:** User can create a campaign (tx on factory), share a link with `campaign_id`, and others can burn and redeem.

**Detailed roadmap (tasks and order):** [Phase 1](phase-1.md) — current project state, 5 blocks (contract → deploy → routing → UI burn/redeem → UI create campaign), completion criteria and checklist.

---

## Phase 2: UX layer

**Goal:** Nice links and better user experience.

- **Supabase setup** (free tier up to 500MB).

- **Create `campaigns` table**  
  Relevant fields: e.g. `id`, `slug`, `factory_address`, `campaign_id` (on-chain), `creator_address`, `created_at`, metadata (name, description, image).

- **Flow when creating campaign**
  - User creates campaign (tx on factory, as in Phase 1).
  - App (or a backend) stores in DB: `slug` (e.g. `event-2025`), `factory_address`, `campaign_id` returned by the factory.

- **Routing:** `/burn/[slug]`  
  - App queries DB: “give me the campaign with this slug”.
  - Gets `factory_address` and `campaign_id`.
  - Reads campaign data on-chain (factory) and shows the same burn/redeem UI.

**Deliverable:** Readable links (`/burn/event-2025`); DB maps slug → contract + campaign_id; chain remains source of truth for burn/redeem logic.

---

## Phase 3: Analytics and features

**Goal:** Full product with visibility for the creator.

- **`analytics_events` table**  
  Events such as: link opened, burn started, burn completed, redeem completed (and, if applicable, campaign_id, timestamp, etc.).

- **“My Schemas” dashboard**  
  List of the user’s campaigns (DB query by `creator_address` or equivalent).

- **Analytics page per campaign**  
  Metrics per campaign (e.g. views, burns, redeems) from `analytics_events` and on-chain data when needed.

**Deliverable:** Creator can view and manage their campaigns and track performance of each.

---

## Contract monetization (options)

Two possible approaches for platform revenue; one or a combination can be chosen (e.g. fixed fee on create + symbolic fee per burn).

### Option 1: Fixed fee when creating campaign

The user pays a fee in tez when calling `create_campaign`; the platform receives that value.

- **Pros:** Predictable revenue per campaign; simple to implement.
- **Cons:** May discourage creation if the fee is high.

### Option 2: Percentage fee per burn/redeem

The platform receives a percentage of the value (or of the reward) on each burn/redeem operation.

- **Pros:** Creator pays only when there is usage; may be more acceptable.
- **Cons:** Revenue depends on volume; contract logic slightly more complex (and for NFTs, “reward_amount” may be in tokens, not tez — fee can be tez or token depending on design).

---

## Summary

| Item | Decision |
|------|----------|
| **Model** | Factory (one contract, many campaigns); link = factory + campaign_id in Phase 1. |
| **Phase 1** | No DB; links `/burn/[campaign_id]`; UI create campaign + burn/redeem. |
| **Phase 2** | Supabase; `campaigns` table; links `/burn/[slug]`; DB maps slug → factory + campaign_id. |
| **Phase 3** | Analytics (`analytics_events` table), “My Schemas” dashboard, analytics page per campaign. |
| **Monetization** | Option 1 (fixed fee on create) and/or Option 2 (percentage per burn); to be decided in final factory design. |

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
