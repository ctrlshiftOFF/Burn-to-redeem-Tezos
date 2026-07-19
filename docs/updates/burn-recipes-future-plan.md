---
name: Per-Token Burn and Credits
overview: Implement per-token burn amounts, credits-per-redeem, and mixed-token burns so creators configure each token's burn rate and redeem cost, while users choose how to combine tokens to earn credits.
todos:
  - id: todo-1771447577454-extq6kdd0
    content: ""
    status: pending
isProject: false
---

# Per-Token Burn Amounts and Credits-per-Redeem

**Status:** Implemented — contract + app core + burn terminal grid/carousel done; **A6 credit-label polish deferred** to post-production ([v1-production-scope.md](v1-production-scope.md))  
**Scope:** contract | app  
**Depends on:** Factory v2 storage (`burn_amount_by_token_id`, `credits_per_redeem`)  
**Related:** [burn-terminal-selection-ui.md](burn-terminal-selection-ui.md)  
**ADR:** —

## Model

```mermaid
flowchart TB
    subgraph Creator [Creator Config]
        Tokens[Select tokens + amount per credit]
        CreditsPerRedeem[Credits needed per redeem]
    end

    subgraph User [User Flow]
        Select[Select token mix]
        Calc[Calculate credits = sum amount_i / burn_amount_i]
        Burn[Single burn transaction]
        Redeem[Redeem when credits >= credits_per_redeem]
    end

    Tokens --> Select
    CreditsPerRedeem --> Redeem
    Select --> Calc
    Calc --> Burn
    Burn --> Redeem
```



**Example**

- Creator: Token A = 1 edition → 1 credit, Token B = 2 editions → 1 credit, Token C = 1 edition → 1 credit; credits_per_redeem = 3
- User burns 1× A + 2× B + 1× C → 1 + 1 + 1 = 3 credits. They can redeem once.

---

## 1. Contract Changes

Modify the existing Factory contract and deploy a new instance (Tezos contracts are immutable). We are on testnet — no need to keep the old contract; the new one replaces it entirely.

**Storage changes in `t_campaign`**

- Replace `burn_amount: nat` with `burn_amount_by_token_id: big_map[nat, nat]` (token_id → amount for 1 credit)
- Add `credits_per_redeem: nat` (default 1)

**Create params**

- **Implemented:** The contract uses `burn_tokens: list[(nat, nat)]` (token_id, amount per credit) and `credits_per_redeem: nat`. The basic structure is in place.

**New entrypoint: `burn_batch`**

```python
params: record(campaign_id, burns: list[(token_id, amount)])
```

- For each `(token_id, amount)` in `burns`:
  - Validate token_id in campaign
  - Get `burn_amount = burn_amount_by_token_id[token_id]`
  - `credits += amount / burn_amount` (integer division)
- Grant `credits` to sender
- Pull each (token_id, amount) from user, forward to burn address (one FA2 transfer with multiple txs)

**Entrypoint strategy**

- Single entrypoint `burn_batch` only (no legacy `burn`)

**Redeem**

- Change `credits >= 1` to `credits >= credits_per_redeem`
- Deduct `credits_per_redeem` instead of 1

**Files**

- [contracts/src/factory.py](contracts/src/factory.py): add types, storage, entrypoints
- [contracts/deploy/deploy_factory.py](contracts/deploy/deploy_factory.py): deploy the updated contract

---

## 2. App: Factory Library

**File:** [src/lib/factory.ts](src/lib/factory.ts)

- Extend `CampaignData` with `burn_amount_by_token_id: Record<number, number>` and `credits_per_redeem: number`
- Extend `CreateAndDepositParams` with `burn_tokens: [number, number][]` and `credits_per_redeem`
- Add `burnBatchForCampaign(tezos, userAddress, campaignId, burns: {tokenId: number, amount: number}[], burnTokenContract)`:
  - FA2 operator approval per unique token_id
  - Call `burn_batch` with `{ campaign_id, burns: burns.map(b => [b.tokenId, b.amount]) }`
- Update `parseCampaign` to read the new fields

---

## 3. Create Wizard

**File:** [src/app/create/wizard/page.tsx](src/app/create/wizard/page.tsx)

- Add `creditsPerRedeem: number` to `WizardFormData` (default 1)
- Add step or field for credits-per-redeem (e.g. in [StepLimits](src/app/create/wizard/_components/step-limits.tsx))
- On submit: build `burn_tokens` from `burnTokenIds` + `burnAmountByTokenId` (or `burnAmount` when allowAll)
- Remove "first token only" logic (line 399); send full per-token config

**File:** [src/app/create/wizard/_components/step-burn-tokens.tsx](src/app/create/wizard/_components/step-burn-tokens.tsx)

- Already supports `burnAmountByTokenId` per token; ensure all selected tokens send their amounts
- When `allowAll`: single `burnAmount` applies to all tokens in collection (requires fetching token list for create)

**File:** [src/app/create/wizard/_components/step-limits.tsx](src/app/create/wizard/_components/step-limits.tsx)

- Add "Credits per redeem" input (min 1): how many credits needed for 1 reward token

---

## 4. Burn Page and Campaign Props

**File:** [src/app/burn/[campaign_id]/page.tsx](src/app/burn/[campaign_id]/page.tsx)

- `handleBurn` currently receives `tokenIds: string[]`. Change to `burns: { tokenId: string; amount: number }[]`
- Call `burnBatchForCampaign` with `burns.map(b => ({ tokenId: Number(b.tokenId), amount: b.amount }))`

**File:** [src/lib/burn-redeem-types.ts](src/lib/burn-redeem-types.ts)

- Change `onBurn: (tokenIds: string[]) => Promise<void>` to `onBurn: (burns: { tokenId: string; amount: number }[]) => Promise<void>`

---

## 5. use-burn-redeem-state Hook

**File:** [src/hooks/use-burn-redeem-state.ts](src/hooks/use-burn-redeem-state.ts)

- Add `burnAmountByTokenId: Record<string, number>` from `campaign.campaignData.burn_amount_by_token_id`
- Add `creditsPerRedeem: number` from `campaign.campaignData.credits_per_redeem` (default 1)
- Compute `totalCreditsFromSelection = sum(amount_i / burn_amount_i)` for `selectedBurnTokens`
- `startProcess`: validate `totalCreditsFromSelection >= 1`; call `onBurn(selectedBurnTokens.map(s => ({ tokenId: s.token.id, amount: s.amount })))` (one batch, not expanded)
- `hasRedeemCredits`: change to `redeemCredits >= creditsPerRedeem`
- `canRedeem`: same, use `creditsPerRedeem`

---

## 6. Burn Panel UI (deferred — post-production, A6)

> **Status:** Not required for v1. Per-token credit labels add UX complexity; core burn flow is shipped. See [v1-production-scope.md](v1-production-scope.md).

**File:** [src/components/campaign-interface/layouts/lcd-terminal/burn-panel.tsx](src/components/campaign-interface/layouts/lcd-terminal/burn-panel.tsx)

- Receive `burnAmountByTokenId` (or derive from campaign) — each token shows "X editions = 1 credit"
- `min` for amount input: use `burnAmountByTokenId[token.id] ?? 1` instead of global `burnAmount`
- Show live: "Credits: X" when user selects tokens (sum of amount_i / burn_amount_i)
- Enable BURN when `totalCredits >= 1`

---

## 7. Redeem Panel (deferred — post-production, A6)

> **Status:** Not required for v1. See [v1-production-scope.md](v1-production-scope.md).

**File:** [src/components/campaign-interface/layouts/lcd-terminal/redeem-panel.tsx](src/components/campaign-interface/layouts/lcd-terminal/redeem-panel.tsx)

- Display "X / Y credits" (e.g. "3 / 3 credits needed") when `creditsPerRedeem > 1`
- Pass `creditsPerRedeem` from campaign for messaging

---

## 8. Compilation and Deployment

- Compile in WSL: `SMARTPY_OUTPUT_DIR=./output python3 deploy/deploy_factory.py`
- Deploy the new contract
- Update `NEXT_PUBLIC_FACTORY_ADDRESS` in `.env` with the new contract address (replaces the old one)

---

## Summary of File Changes


| Layer     | Files                                                                       |
| --------- | --------------------------------------------------------------------------- |
| Contract  | `contracts/src/factory.py`, `contracts/deploy/deploy_factory.py`            |
| Lib       | `src/lib/factory.ts`, `src/lib/burn-redeem-types.ts`                        |
| Wizard    | `src/app/create/wizard/page.tsx`, `step-burn-tokens.tsx`, `step-limits.tsx` |
| Burn page | `src/app/burn/[campaign_id]/page.tsx`                                       |
| Hooks     | `src/hooks/use-burn-redeem-state.ts`                                        |
| UI        | `burn-panel.tsx`, `redeem-panel.tsx`, `lcd-terminal/index.tsx`              |


