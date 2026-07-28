# Campaign name and slug (on-chain)

**Status:** Implemented — live on Shadownet (`KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW`, 2026-07-28); set `NEXT_PUBLIC_FACTORY_ADDRESS` for other networks  
**Scope:** contract | app  
**Depends on:** New Factory deploy  
**Related:** Horizon A4 / B5; [schemas-shareable-links.md](../architecture/schemas-shareable-links.md)  
**ADR:** [ADR-002](../architecture/decisions.md#adr-002)

Each campaign keeps a sequential `campaign_id` (0, 1, 2, …) and gains a human-readable **name** plus a **URL slug** of the form `{slug_base}-id{campaign_id}` (example: `summer-drop-edition-1-id50`). The app shares `/burn/{slug}`; burn/redeem entrypoints continue to use `campaign_id` internally.

---

## 1. Goals

| Goal | Approach |
|------|----------|
| Human-friendly share links | `/burn/summer-drop-edition-1-id50` |
| Keep a global counter | `campaign_id` / `next_campaign_id` unchanged as technical identity |
| Everything on-chain | `name`, `slug_base`, `slug` in campaign storage; `slug_index` for resolution |
| No `#` in URLs | Number is part of the path (`-id50`), not a URL fragment |

Non-goals for this change: editable slug after create, per-creator slug namespaces, Supabase/DB metadata.

---

## 2. Slug format (closed decisions)

### 2.1 Final slug

```text
{slug_base}-id{campaign_id}
```

Examples:

| `slug_base` (from UI) | `campaign_id` | Final `slug` |
|-----------------------|---------------|--------------|
| `summer-drop` | `50` | `summer-drop-id50` |
| `meu-slug-edition-1` | `0` | `meu-slug-edition-1-id0` |

### 2.2 Who builds what

| Layer | Responsibility |
|-------|----------------|
| **UI** | Campaign **name** (display). Auto-generate **`slug_base`** from the name: lowercase, strip accents, spaces → `-`, drop invalid chars, collapse `--`, trim leading/trailing `-`. Field is editable before submit. |
| **Contract** | Validate `slug_base`. Assign `campaign_id`. Set `slug = slug_base + "-id" + nat_to_string(campaign_id)`. Write `slug_index[slug] = campaign_id`. Store `name` as provided (display string). |
| **App after create** | Share `/burn/{slug}` (not only `/burn/{campaign_id}`). |

The creator **never** types the final slug with the id suffix. The id is known only at transaction time; the contract appends `-id{N}`.

### 2.3 `slug_base` rules (contract + UI)

| Rule | Value |
|------|--------|
| Charset | `a-z`, `0-9`, `-` only |
| Length | 3–40 characters |
| Edges | Must not start or end with `-` |
| Consecutive | No `--` |
| Case | Reject uppercase (UI normalizes before send) |
| Recommended | Reject `slug_base` that ends with `-id` (avoids `foo-id-id50`) |

### 2.4 Name (display)

- Free-text string for UI (spaces, accents allowed within a max length, e.g. 64).
- Stored on-chain as `name`.
- Used in `/campaigns`, preview banner, terminal status — not as the URL path.

### 2.5 Preview of the projected slug

Before create, the UI may call `get_next_campaign_id()` and show:

```text
{slug_base}-id{next_campaign_id}
```

This is an **estimate**. Concurrent creates can bump the id; the authoritative slug is the one written in `create_and_deposit`.

---

## 3. Contract changes (`contracts/src/factory.py`)

Requires a **new factory deploy** (storage shape changes). Existing campaigns on an old factory are not migrated.

### 3.1 Types

**`t_campaign`** — add:

| Field | Type | Notes |
|-------|------|--------|
| `name` | `sp.string` | Display title |
| `slug_base` | `sp.string` | Human part only |
| `slug` | `sp.string` | Full `{slug_base}-id{id}` |

**`t_create_and_deposit_params`** — add:

| Field | Type | Notes |
|-------|------|--------|
| `name` | `sp.string` | Required, non-empty, max length |
| `slug_base` | `sp.string` | Required; validated per §2.3 |

### 3.2 Storage

| Key | Type | Purpose |
|-----|------|---------|
| `slug_index` | `big_map[string, nat]` | Resolve `slug` → `campaign_id` |

`campaigns` and `next_campaign_id` remain the source of truth for burn/redeem/withdraw.

### 3.3 `create_and_deposit`

1. Existing checks (burn tokens, deposit, fee, time window) unchanged.
2. Validate `name` (non-empty, length ≤ max).
3. Validate `slug_base` (§2.3).
4. `campaign_id = next_campaign_id`.
5. Build `slug = slug_base + "-id" + string(campaign_id)`.
6. Assert `slug` not in `slug_index` (safety; id suffix should make collisions impossible).
7. Write campaign record including `name`, `slug_base`, `slug`.
8. `slug_index[slug] = campaign_id`.
9. Increment `next_campaign_id`; fee + FA2 deposit as today.

Optional: emit event `CampaignCreated(campaign_id, slug, creator)` for explorers.

### 3.4 Views

| View | Change |
|------|--------|
| `get_campaign(campaign_id)` | Return record including `name`, `slug_base`, `slug` |
| `get_campaign_by_slug(slug)` | **New** — return campaign (or id + campaign); error if missing |
| `get_next_campaign_id()` | Unchanged — used by UI for projected slug |

Burn/redeem/withdraw entrypoints keep taking `campaign_id` (nat). No change to those param shapes.

### 3.5 Errors (suggested)

| Error | When |
|-------|------|
| `NAME_EMPTY` / `NAME_TOO_LONG` | Invalid display name |
| `INVALID_SLUG_BASE` | Charset, length, or shape of `slug_base` |
| `SLUG_TAKEN` | `slug` already in `slug_index` (should not happen with id suffix) |

### 3.6 Tests (`contracts/tests/`)

- Valid `slug_base` → stored `slug` equals `{base}-id{N}`.
- Invalid `slug_base` (uppercase, accents, empty, too long, `--`) → revert.
- Same `slug_base` for two campaigns → distinct slugs (`…-id12`, `…-id47`).
- `get_campaign_by_slug` returns the correct campaign.
- Update `scripts/test-factory-shadownet.js` to pass `name` / `slug_base`.

### 3.7 Docs to update after implement

- `docs/architecture/contracts/factory-spec.md` — storage, params, views
- `docs/architecture/flow-ui-factory.md` — links `/burn/[slug]`
- `docs/architecture/roadmap/implementation.md` — Phase 2 slug no longer requires Supabase for this feature

---

## 4. Frontend / library changes

### 4.1 Helpers (`src/lib/campaign-slug.ts` — new)

| Function | Role |
|----------|------|
| `slugifyBase(name: string): string` | Accents off, lowercase, spaces → `-`, sanitize |
| `validateSlugBase(base: string): string \| null` | Mirror contract rules; return error message or null |
| `buildProjectedSlug(base: string, nextId: number): string` | `{base}-id{nextId}` |
| `parseBurnRouteParam(param: string)` | `{ kind: 'id', id }` if all digits; else `{ kind: 'slug', slug }` |

### 4.2 `src/lib/factory.ts`

| Change | Detail |
|--------|--------|
| `CampaignData` | Add `name`, `slug_base`, `slug` |
| `CreateAndDepositParams` | Add `name`, `slug_base` |
| `parseCampaign` | Map new fields |
| `getCampaignBySlug` | Call `get_campaign_by_slug` |
| `createAndDeposit` | Send `name` / `slug_base`; return `{ campaignId, slug, opHash }` |
| `matchesCreateParams` | Optionally match on `slug_base` when resolving id after tx |

### 4.3 Wizard (`src/app/create/wizard/`)

| Change | Detail |
|--------|--------|
| Form fields | `campaignName` + derived/editable `slugBase` |
| Step | Prefer Limits (step 5) or Review (step 6) — one place, clear copy |
| Validation | `validateSlugBase` in preview + submit paths |
| Review | Show name, projected slug (`…-id{N}` via `getNextCampaignId`) |
| After create | Copy / open `/burn/{slug}` |
| Preview draft | Persist `name` + `slugBase` in session draft |

### 4.4 Preview (`/create/preview`)

- Build `CampaignData` with name / projected slug for display.
- Banner or terminal status shows campaign name.
- Still `isPreview: true` — no shareable live link until on-chain create.

### 4.5 Route `/burn/[slug]`

Rename/adapt `src/app/burn/[campaign_id]/page.tsx` → param accepts **slug or legacy numeric id**:

1. If param matches `^\d+$` → `getCampaign(id)` (backward compatible).
2. Else → `getCampaignBySlug(param)`.
3. 404 if missing.

Internal actions (`burn_batch`, `redeem`) still use resolved `campaignId`.

### 4.6 Listings and links

| Surface | Change |
|---------|--------|
| `/campaigns` | Title = `name`; subtitle `#id` / slug; `href=/burn/{slug}` |
| Admin campaigns tab | Same link shape |
| Wizard “Open campaign” / Copy link | Use slug URL |
| Terminal status (optional) | Show name + `#id` |

### 4.7 Preview draft / types

- `CampaignPreviewDraft` / `CampaignProps` consumers: carry `name` / `slug` for display.
- Layout changes to burn/redeem panels remain shared between live and preview (unchanged by this feature).

---

## 5. Implementation order

```text
1. Contract + SmartPy tests (WSL)
2. factory.ts + campaign-slug.ts
3. Wizard field + validation + createAndDeposit payload
4. /burn/[slug] resolution (+ numeric fallback)
5. Preview draft + Review projected slug
6. /campaigns + admin links
7. Deploy factory (testnet) + E2E script + env address
8. Update factory-spec.md and flow docs
```

---

## 6. Compatibility

| Case | Behaviour |
|------|-----------|
| Old links `/burn/47` | Still work via numeric param fallback |
| Old factory without slug fields | Not supported — new address after redeploy |
| Same `slug_base` twice | Allowed; final slugs differ by `-idN` |

---

## 7. Summary checklist

**Contract**

- [x] `name`, `slug_base`, `slug` on campaign
- [x] `slug_base` (+ `name`) on `create_and_deposit`
- [x] `slug_index` big_map
- [x] Build `{slug_base}-id{campaign_id}` on create
- [x] `get_campaign_by_slug` (+ `get_campaign_id_by_slug`)
- [x] Tests + Shadownet E2E script params
- [x] Redeploy Factory on Shadownet / production + update `NEXT_PUBLIC_FACTORY_ADDRESS` (Shadownet: `KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW`, 2026-07-28; prior: `KT19scHPrWx6wXaM1kdFkoFV5qx5BxL4PLcC`)

**UI**

- [x] Name → auto `slug_base` (editable)
- [x] Projected slug in Review / Preview
- [x] Create returns / shares `/burn/{slug}`
- [x] Route resolves slug or numeric id
- [x] Campaigns + admin use slug links

---

*Burn-to-Redeem Tezos documentation · 2026-07-17*
