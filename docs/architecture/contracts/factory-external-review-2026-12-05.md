# External security review — 2026-12-05

**Status:** Recorded — not triaged. No product decision in this file has been accepted or rejected. The comparison with existing decisions is [factory-external-review-2026-12-05-comparison.md](factory-external-review-2026-12-05-comparison.md).
**Source:** External review by Jack ([jtez.xyz](https://jtez.xyz/), [github.com/melon-dog](https://github.com/melon-dog)). The text was produced by his agent. This project did not write it.
**Repository reviewed:** `ctrlshiftOFF/Burn-to-redeem-Tezos`
**Commit reviewed:** `6cea9c8`
**Network:** Tezos Shadownet
**Factory reviewed:** `KT19fWVnFfCWg78N4pQnTAfY1Dd9BAssfqHr`
**Review date:** 2026-12-05
**Review type:** Source review + targeted SmartPy reproduction + on-chain verification. This is not a formal audit or formal verification.
**Related:** [Comparison with project decisions](factory-external-review-2026-12-05-comparison.md), [factory-spec.md](factory-spec.md), [factory-security.md](factory-security.md), [rigorous audit (AR-1…AR-5)](factory-audit-2026-07-22.md), [D-14](../decisions.md#d-ids)

Finding IDs in this report are `F-01`…`F-08`. They are not the July pre-deploy IDs `F-1`…`F-5`.

This file keeps the review as received. Fix status is tracked in the comparison note, not by rewriting this narrative.

---

## 1. Executive summary

The Factory contract is generally well structured: checks-effects-interactions, exact tez fee checks, `locked_tokens` custody accounting, two-step platform-wallet transfer, and redeem-capacity guards. The live Shadownet Factory code matches the repository source compiled with `contracts/deploy/config.py`.

However, there are 2 High and 6 Medium findings. The most important are:

1. **F-01 — High:** the contract does not reject a campaign where the same FA2 token is both burned and rewarded. This allows a user to recycle the same token and drain the reward deposit.
2. **F-02 — High:** the frontend disables redeem immediately when a campaign is closed by its creator, even though the contract allows redemptions during the post-close grace period. Users with credits can lose them.

The remaining Medium findings are economic/policy risks, a fake-FA2 trust issue, a redeem DoS vector, an uncapped creator fee, and a CI gap that lets contract regressions ship unnoticed.

No evidence of malicious code was found. There are no private keys, seed phrases, or key-exfiltration endpoints in the repository, history, or deployed bundle. The only suspicious-looking artifact is a debug fetch to `127.0.0.1:7477`, which is blocked by the production CSP and is a leftover from development instrumentation.

## 2. Scope and method

### In scope

- `contracts/src/factory.py` — campaign creation, burn/redeem accounting, fees, closure, grace period, recovery functions.
- `contracts/src/fa2_test_token.py` — test FA2 used by the suite.
- Frontend blockchain integration: `src/lib/factory.ts`, `src/lib/campaign-lifecycle.ts`, `src/hooks/use-burn-redeem-state.ts`, campaign page and wizard.
- Deployment configuration and live contract state on Shadownet.

### Out of scope

- Formal verification.
- Mainnet deployment review.
- Wallet internals (Temple/Beacon).
- objkt/TzKT service internals.
- Visual/accessibility review of the terminal UI.

### Verification performed

- Compiled `contracts/src/factory.py` with SmartPy 0.25.3 using `contracts/deploy/config.py`.
- Compared the compiled parameter, storage, code, and all view sections against the on-chain code at `KT19fWVnFfCWg78N4pQnTAfY1Dd9BAssfqHr` via TzKT. They are identical; only JSON section order differs. The findings below apply to the live contract.
- Ran the existing contract test suite: exit code 0.
- Ran the frontend test suite: 151 tests passed.
- Reproduced F-01 with a targeted SmartPy scenario using the repository’s own Factory and FA2 test token.
- Inspected the deployed JS bundle for external hosts, key/seed handling, and non-standard exfiltration paths.

### Note on live access

Automated HTTP probes from the review environment received HTTP 500 on app routes, while the owner reports normal browser access. This may be bot/edge protection or an environment-specific deployment issue. It is not counted as a security finding in this report. If it is not intentional, check the Vercel function logs and the Taquito/node-fetch server-side tracing. If it is intentional bot protection, document it so automated scanners do not report an outage.

### Positive controls observed

- No hardcoded private keys (`edsk`, `spsk`, `p2sk`) in the repository, full git history, or deployed bundle.
- No seed-phrase or private-key prompts. Signing is delegated to Beacon/Temple.
- Standard endpoints only: Tezos RPC, objkt, WalletConnect/Beacon. The only odd endpoint is the localhost debug ingest noted below.
- CSP is present and reasonably strict; `unsafe-eval` is not allowed.
- No `dangerouslySetInnerHTML` in `src/`; React escapes campaign names and metadata.

## 3. Findings (Medium and above)

### Summary

| ID | Severity | Component | Finding |
|----|----------|-----------|---------|
| F-01 | High | Factory contract | Same FA2 token can be both burn and reward → recycle and drain reward deposit |
| F-02 | High | Frontend lifecycle | UI blocks redeem during creator-close grace → users can lose credits |
| F-03 | Medium | Factory contract | Creator can withdraw after natural-end grace, taking uncommitted rewards meant for community |
| F-04 | Medium | Factory contract | Global fee/grace/split changes apply retroactively to open campaigns |
| F-05 | Medium | Factory + UI | Arbitrary FA2 contracts and no deposit verification → fake reward / scam campaigns |
| F-06 | Medium | Factory contract | A fee recipient that rejects tez can block all redemptions for a campaign |
| F-07 | Medium | Factory + UI | Creator redeem fee has no upper bound → user overpayment risk |
| F-08 | Medium (process) | CI | SmartPy contract tests are not run in CI |

### F-01 — Same token can be both burn and reward (High)

**Location:** `contracts/src/factory.py`, `create_and_deposit`, after `burn_amount_by_token_id` is built (around lines 454–459) and before the campaign record is written (around lines 473–494).

**What is wrong**

`create_and_deposit` accepts any `reward_token_contract` and `reward_token_id`, including a token that is also in `burn_items`. There is no on-chain check that the reward token is not one of the burn tokens.

The README states the opposite:

> `README.md:9` — “The reward token cannot also be in the burn list.”

The wizard blocks the exact same token in the UI (`src/app/create/wizard/page.tsx:439-442`, `wizard-validation.ts:416`), but the contract is permissionless. Anyone can call `create_and_deposit` directly and bypass the UI.

**Impact**

If the same FA2 contract + same `token_id` is both burned and rewarded, a user can recycle the same token:

- Burn 1 edition → earn 1 credit.
- Redeem 1 credit → receive `reward_amount` editions from the Factory deposit.
- Burn the received editions again → earn more credits.
- Repeat until the reward deposit is exhausted.

With `reward_amount = 2` and a deposit of 100, starting from 1 edition, the attacker ends with 8 editions and the Factory deposit drops from 100 to 86 in three cycles. With `reward_amount = 1`, the same 1 edition can be recycled indefinitely, destroying the deposit one edition at a time.

`total_max` / `per_address_max` do not fix this. They only limit how many times one wallet can redeem; the attacker can use multiple wallets. The UI block is not a security boundary.

**Reproduction**

A targeted SmartPy scenario using the repository’s Factory and FA2 test token:

- Same FA2 for burn and reward.
- `burn_amount = 1`, `credits_per_redeem = 1`, `reward_amount = 2`, deposit = 100.
- Attacker starts with 1 edition.
- Three cycles: burn 1 / redeem 2, burn 2 / redeem 4, burn 4 / redeem 8.
- Result: attacker balance 1 → 8; Factory reward balance 100 → 86.

The existing contract suite passes but does not cover this case.

**Recommended fix**

Add an on-chain check after building `burn_amount_by_token_id`:

```python
# Same FA2 contract is allowed with different token IDs (the live campaigns use this).
# Reject only the exact same token ID being both burned and rewarded.
if params.reward_token_contract == params.burn_token_contract:
    assert not (
        params.reward_token_id in burn_amount_by_token_id
    ), "REWARD_TOKEN_IN_BURN_LIST"
```

Add two regression tests:

1. Negative test: same contract + same `token_id` in `burn_items` must fail with `REWARD_TOKEN_IN_BURN_LIST`.
2. Positive test: same contract + different `token_id` must still succeed, so the existing live use case is not broken.

**Deployment note**

The Factory is immutable. Fixing F-01 requires deploying a new Factory and updating `NEXT_PUBLIC_FACTORY_ADDRESS`. Existing campaigns can finish on the old contract. At the time of review, the three live campaigns use the same FA2 contract but different token IDs, so none of them is currently exploitable. Do not treat this as an active incident, but do not create a new campaign with the same token before the fix.

### F-02 — UI blocks redeem during creator-close grace (High)

**Location:**

- `src/lib/campaign-lifecycle.ts:27` — `if (data.ended_at) return 'closed'`
- `src/lib/campaign-lifecycle.ts:58-59` — `canRedeemInCampaign` returns true only for `'live'`
- `src/hooks/use-burn-redeem-state.ts:652-662` — `hasRewardAvailable` and `canRedeem` depend on `canRedeemInCampaign`

**What is wrong**

The contract allows redemptions during the grace period after a creator closes a campaign:

- `contracts/src/factory.py:745-752`: if `ended_at` is set, redeem is allowed while `credits_outstanding > 0` and `sp.now < ended_at + grace_period`.
- `docs/architecture/contracts/factory-spec.md:64,98`: “Users with credits may redeem during that window.”

The frontend does the opposite: as soon as `ended_at` is set, `getCampaignLifecycleStatus` returns `'closed'`, and `canRedeemInCampaign` returns false. The redeem button is disabled and `executeRedeem` cannot be reached.

**Impact**

A creator can close a campaign early via `withdraw`. Users who burned tokens and hold credits have a grace window to redeem, but the app will not let them. If they do not use an explorer manually, their credits expire and `claim_expired` sends the remaining rewards to the community wallet. This is a direct user-loss path.

**Related issue**

The burn flow is also not gated by lifecycle. `startProcess` in `use-burn-redeem-state.ts` does not check `ended_at`; a closed campaign can still let the user select tokens and sign a `burn_batch` that reverts with `CAMPAIGN_CLOSED`, wasting gas. Fix this together with F-02.

**Recommended fix**

1. Add `credits_outstanding` to the client campaign model:
   - `src/lib/factory.ts`: add `credits_outstanding: number` to `CampaignData`.
   - `parseCampaign`: add `credits_outstanding: num(raw.credits_outstanding)`.
2. Read the on-chain grace period:
   - `getGracePeriod(tezos)` already exists in `src/lib/factory.ts:617`.
   - Fetch it in the campaign page or in `useBurnRedeemState`, with a fallback to `DEFAULT_GRACE_PERIOD_SECONDS` while loading.
3. Split the lifecycle into distinct states:

```ts
type CampaignLifecycleStatus =
  | 'scheduled'
  | 'live'
  | 'creator-grace'   // ended_at set, redeem still open
  | 'ended-grace'     // end_time passed, redeem closed
  | 'depleted'
  | 'closed'
```

Suggested logic:

```ts
if (data.ended_at) {
  const closeMs = new Date(data.ended_at).getTime()
  const graceMs = gracePeriodSeconds * 1000
  if (
    data.credits_outstanding > 0 &&
    data.reward_balance >= data.reward_amount &&
    now.getTime() < closeMs + graceMs
  ) {
    return 'creator-grace'
  }
  return 'closed'
}

if (data.start_time && now < new Date(data.start_time)) return 'scheduled'
if (data.reward_balance < data.reward_amount) return 'depleted'
if (data.end_time && now >= new Date(data.end_time)) return 'ended-grace'
return 'live'
```

4. Update the predicates:

```ts
canRedeemInCampaign = status === 'live' || status === 'creator-grace'
canBurnInCampaign = status === 'live'
```

5. Update the UI:
   - `hasRewardAvailable` uses `canRedeemInCampaign` with the actual grace period.
   - `startProcess` checks `canBurnInCampaign` and shows a clear message when burning is closed.
   - Rename the natural-end `'ended-grace'` label from “Grace” to something like “Ended — creator cleanup,” because redeem is not open there.
6. Update `campaign-lifecycle.test.ts`:
   - Creator close inside grace → `creator-grace`, redeem true.
   - Creator close after grace → `closed`, redeem false.
   - Natural `end_time` passed → `ended-grace`, redeem false.
   - No end / open → `live`, redeem true and burn true.

**Acceptance criteria**

- A campaign closed by its creator within grace shows redeem enabled and redeem can be signed from the app.
- The same campaign after grace shows redeem disabled.
- A campaign past its natural `end_time` never enables redeem.
- Burn is disabled for closed/ended campaigns before the wallet is prompted.

### F-03 — Creator can withdraw after natural-end grace (Medium)

**Location:** `contracts/src/factory.py:884-920`, `withdraw`.

**What is wrong**

`withdraw` only checks that `ended_at` is `None` and that the sender is the campaign creator. It does not check whether `end_time + grace_period` has already passed.

The documented policy says that after natural end + grace, anyone can call `claim_expired` and the remaining rewards go to `community_wallet`. In practice, the creator can call `withdraw` after that deadline and take the uncommitted portion. `claim_expired` is optional, so the creator can front-run it.

This is already documented as accepted AR-3 in the internal audit. It still contradicts the stated community-claim policy and should be revisited before mainnet.

**Recommended fix**

Add a deadline to `withdraw`:

```python
# In withdraw, after the creator/balance checks and before effects:
match campaign.end_time:
    case Some(end):
        assert sp.now < sp.add_seconds(
            end, self.data.grace_period
        ), "WITHDRAW_WINDOW_CLOSED"
    case None:
        pass
```

This preserves the intended flow:

- Creator can close before `end_time`, or within `end_time + grace`.
- After that window, only `claim_expired` can move the remaining rewards.
- Campaigns with no `end_time` remain closable at any time, which is the existing design.

Add a test: `withdraw` after `end_time + grace` fails with `WITHDRAW_WINDOW_CLOSED`; `claim_expired` succeeds.

If the product decision is to keep AR-3, document it explicitly in the UI and docs, because “anyone can claim expired” is currently not guaranteed.

### F-04 — Global fee/grace/split changes apply retroactively (Medium)

**Location:**

- `set_redeem_fee_default` (`factory.py:1187`)
- `set_grace_period` (`factory.py:1107`)
- `set_redeem_fee_split` (`factory.py:1161`)
- `set_redeem_min_fee_split` (`factory.py:1197`)
- `set_redeem_platform_surcharge` (`factory.py:1210`)
- Read at redeem time in `redeem` (`factory.py:785-871`) and at closure time in `withdraw` / `claim_expired`.

**What is wrong**

These settings are global. A campaign created under one fee/grace/split regime can be settled under different terms later:

- A campaign with `redeem_fee = 0` charges the current `redeem_fee_default` at redeem time.
- A custom-fee campaign uses the current global split at redeem time.
- The creator’s share can be reduced after users have burned.
- The grace period can be shortened from 3 days to 1 day.
- The platform surcharge can be changed.

Users cannot renegotiate after burning. This is a fairness and centralization risk. It is especially relevant if the platform wallet is a single key.

**Recommended fix**

Snapshot the relevant parameters per campaign at creation. Add fields to `t_campaign`, for example:

```text
grace_period_snapshot: int
redeem_fee_default_snapshot: mutez
redeem_split_community_snapshot: nat
redeem_split_creator_snapshot: nat
redeem_split_platform_snapshot: nat
redeem_min_fee_community_snapshot: nat
redeem_platform_surcharge_snapshot: nat
```

Set them in `create_and_deposit` from current storage, then use the campaign snapshots in `redeem`, `withdraw`, and `claim_expired`.

Alternative: make the setters apply only to new campaigns (versioned settings). This is less invasive but requires versioning.

**Acceptance criteria**

- Changing any global fee/grace/split after a campaign is created must not change that campaign’s existing terms.
- New campaigns use the new settings.
- Add tests for both old and new campaigns after a settings change.

This requires a new Factory deployment.

### F-05 — Arbitrary FA2 contracts and unverified reward deposits (Medium)

**Location:** `contracts/src/factory.py:510-518` (reward transfer during create), `_fa2_transfer` at `:290-309`.

**What is wrong**

`create_and_deposit` accepts any `reward_token_contract` / `burn_token_contract` and calls its `transfer` entrypoint. The contract does not verify that the reward tokens actually arrived.

A malicious or broken FA2 can:

- Return success without transferring the reward tokens (phantom campaign).
- Ignore the `to_` field and send burned tokens elsewhere.
- Implement a `transfer` entrypoint with unexpected behavior.

The wizard uses objkt-indexed collections, which reduces the risk, but the Factory is permissionless. A direct on-chain caller can create a campaign with a fake reward token; users may burn real tokens and receive nothing.

The internal docs acknowledge trust in FA2 contracts (`factory-security.md` §3.3), but the risk is not mitigated.

**Recommended fix**

Preferred: add a platform-managed whitelist of verified FA2 contracts, at least for `reward_token_contract`:

```text
trusted_fa2: big_map[address, bool]
```

- `set_trusted_fa2(address, bool)` — platform only.
- `create_and_deposit` asserts `reward_token_contract` is trusted.
- Optionally assert the burn token is trusted too.
- Add a view `is_trusted_fa2(address)` for the UI.

If balance verification is required, use a two-step deposit instead of trying to check the balance in the same transaction:

1. `deposit_reward(campaign_id, amount)` pulls the tokens.
2. `activate_campaign(campaign_id)` checks the Factory balance via the FA2 `get_balance` view and creates the campaign.

A single-transaction balance check after `sp.transfer` is not reliable because queued operations have not executed yet. Do not implement a naive “check after transfer” in the same entrypoint.

UI-side mitigation:

- Only show objkt/whitelisted collections in the wizard.
- Show a verified badge and a warning when the reward contract is outside the whitelist.
- Do not let the user create a campaign with an unverified reward token.

**Acceptance criteria**

- Creating a campaign with a non-whitelisted reward token fails.
- A malicious FA2 that lies about transfer cannot create a phantom campaign.
- The existing live collections remain usable via the whitelist.

This requires a contract change and a new Factory deployment, or a UI-only restriction if the team accepts the on-chain risk.

### F-06 — A fee recipient that rejects tez can block all redeems (Medium)

**Location:** `contracts/src/factory.py:842-871`, fee distribution inside `redeem`.

**What is wrong**

`redeem` pays fees with `sp.send` to:

- `community_wallet`
- `campaign.creator` (when the campaign has a custom fee)
- `platform_wallet`

If any recipient rejects tez, the entire redeem transaction reverts. A campaign creator that is a contract without a default entrypoint can therefore block all redemptions for that campaign. Users’ credits can expire while the creator’s address rejects payments.

This is documented as accepted AR-5, but it remains a griefing/DoS vector.

**Recommended fix**

Use a pull-payment pattern for creator fees at minimum:

- Add `pending_fees: big_map[address, mutez]`.
- In `redeem`, credit the creator’s share to `pending_fees[creator]` instead of `sp.send`.
- Add `withdraw_fees()` that lets the sender withdraw their accumulated fees.

Keep direct `sp.send` only for operator-controlled addresses (`platform_wallet`, `community_wallet`) that are known to accept tez, or use pull-payment for all three.

Alternative: restrict campaign creators to implicit accounts (`tz1`–`tz4`) in the UI and document that contract creators with rejecting default entrypoints are unsupported. This is weaker because it does not protect direct on-chain creators.

**Acceptance criteria**

- A creator contract that rejects tez cannot block redeem.
- The creator can withdraw accumulated fees later.
- Platform/community fee payments still work or are also pull-based.

### F-07 — Creator redeem fee has no upper bound (Medium)

**Location:** `contracts/src/factory.py:461-466`, `create_and_deposit` fee validation.

**What is wrong**

The contract requires `redeem_fee == 0` or `redeem_fee >= redeem_fee_default`, but there is no maximum. A creator can set an arbitrarily high fee, for example 1000 XTZ, while offering a reward. The UI shows the cost in the confirmation review, but a user who does not read it carefully can overpay.

The platform surcharge is capped at 25%, but the creator fee itself is not capped.

**Recommended fix**

Choose one or both:

1. Add a protocol-level cap:

```python
MAX_REDEEM_FEE = sp.mutez(50_000_000)  # example: 50 XTZ
assert params.redeem_fee <= MAX_REDEEM_FEE, "REDEEM_FEE_TOO_HIGH"
```

The exact cap is a product decision. A percentage-based cap relative to `redeem_fee_default` is another option.

2. Add a strong UI warning for fees above a threshold, and require an explicit confirmation that shows the total cost in XTZ and the reward amount.

**Acceptance criteria**

- Creating a campaign with a fee above the chosen cap fails with a clear error.
- The UI cannot hide the fee from the user.
- Normal live campaigns (5 XTZ default) remain valid.

This requires a contract change and a new Factory deployment if a protocol cap is added.

### F-08 — SmartPy contract tests are not run in CI (Medium, process)

**Location:** `.github/workflows/ci.yml:38-39`.

**What is wrong**

The CI job runs lint, frontend tests, and build, but it explicitly excludes the SmartPy contract tests:

> “SmartPy contract tests are not included here because compilation/test requires WSL/Ubuntu tooling.”

The contract is the most critical part of the project, and F-01 is exactly the kind of regression the existing suite should catch but currently does not. Manual testing in WSL is not enough for a contract that handles user assets.

**Recommended fix**

Add a Linux CI job:

```yaml
contracts:
  name: SmartPy contract tests
  runs-on: ubuntu-latest
  steps:
    - uses: actions/checkout@v4
    - uses: actions/setup-python@v5
      with:
        python-version: '3.11'
    - run: pip install smartpy-tezos==0.25.3
    - run: cd contracts && SMARTPY_OUTPUT_DIR=./test_output python tests/test_factory.py
    - run: cd contracts && SMARTPY_OUTPUT_DIR=./test_output python tests/test_fa2_transfer_compat.py
```

Also:

- Add the F-01 regression test and the F-02 lifecycle tests.
- Pin the SmartPy version to avoid toolchain drift.
- Align the web CI Node version with the README requirement (Node 22+); the current CI uses Node 20.

**Acceptance criteria**

- A pull request that removes the same-token check fails CI.
- A pull request that breaks the contract suite fails CI.
- The contract tests run on every PR and push to main.

## 4. Recommended fix order

### P0 — before creating new campaigns or inviting users

1. **F-01:** add the same-token check, tests, deploy Factory v2, update `NEXT_PUBLIC_FACTORY_ADDRESS`. The current live campaigns are not affected, but new direct on-chain campaigns could be.
2. **F-02:** fix the lifecycle so creator-grace allows redeem and closed campaigns cannot prompt a burn. This is frontend-only and prevents user credit loss on the current Factory.
3. **F-08:** add contract tests to CI, including the F-01 and F-02 regressions, so the fixes stay fixed.

### P1 — before mainnet

4. **F-03:** add the withdraw deadline if the community-claim policy is to be enforced.
5. **F-04:** snapshot fee/grace/split parameters per campaign.
6. **F-05:** whitelist/verify FA2 contracts and update the wizard.
7. **F-06:** pull-payment for creator fees, or restrict creators to implicit accounts.
8. **F-07:** cap or strongly warn on creator fees.

### P2 — hardening

- Multisig/timelock for `platform_wallet` and `community_wallet`.
- A pause/emergency mechanism for mainnet, with clear governance.
- Dependency updates (`npm audit` currently reports 1 critical and 5 high; most are dev/DoS, not key theft).
- Replace the in-memory rate limiter with a shared store if the admin APIs need real protection.
- Improve `recover_tokens` support for FA2s without a `get_balance` view.

## 5. Non-blocking cleanup (below Medium)

These do not block the audit but are worth fixing:

1. **Debug instrumentation in production.** `src/hooks/use-lcd-panel-fit.ts:37-60` sends viewport data to `http://127.0.0.1:7477/ingest/...` on every resize. The production CSP blocks it, but it is dead debugging code. Remove the `#region agent log` block and add a CI grep for `127.0.0.1:7477` / `#region agent log`.
2. **Dependency audit.** `npm audit --omit=dev` reports 1 critical and 5 high. The critical `cross-spawn` is dev-only via eslint; the runtime wallet stack has `@walletconnect/utils` / `elliptic` advisories. Run `npm audit fix` without `--force`, update Taquito/Beacon/WalletConnect, and re-run tests.
3. **Admin API rate limiting.** `/api/admin/revenue` and `/api/admin/leaderboard` are unauthenticated and use an in-memory rate limiter keyed by the first `x-forwarded-for` value. The data is mostly public on-chain, but the limiter is per serverless instance and spoofable. Use a shared store or document that these routes are public.
4. **Campaign ID resolution.** `createAndDeposit` resolves the new campaign by scanning the last 50 IDs and matching parameters. Two identical campaigns created concurrently by the same creator can resolve to the wrong ID. Prefer parsing the `CampaignCreated` event or the operation result.

## 6. Conclusion

The project is not a phishing clone: the deployed contract matches the repository source, the deployment is linked from the repository, and no key/seed exfiltration was found. The main risks are contract-level economic correctness and one frontend/contract mismatch.

Do not use this Factory for mainnet without fixing F-01, F-02, F-03, F-04, F-05, F-06, and F-07, and without an independent external audit. For Shadownet, the current live campaigns are not affected by F-01, but the frontend issue F-02 should be fixed before inviting users to burn.

---

*External review recorded 2026-12-13. Narrative is the reviewer’s, dated 2026-12-05. Do not rewrite it to match later fixes.*
