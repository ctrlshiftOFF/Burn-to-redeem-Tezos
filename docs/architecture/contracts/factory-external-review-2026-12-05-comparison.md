# External review compared with project decisions — 2026-12-05

**Status:** F-02 fixed in the app (2026-12-13). The other findings below are still open: none of F-01 or F-03…F-08 has been implemented, accepted, or rejected as a new decision.
**Source review:** [factory-external-review-2026-12-05.md](factory-external-review-2026-12-05.md), by Jack ([jtez.xyz](https://jtez.xyz/), [github.com/melon-dog](https://github.com/melon-dog)). Produced by his agent. Not a formal audit. Not written by this project.
**Subject of that review:** commit `6cea9c8`, Shadownet Factory `KT19fWVnFfCWg78N4pQnTAfY1Dd9BAssfqHr` (the factory named in [community-test-form.md](../../guides/community-test-form.md)).
**This note compares that review to:** [factory-spec.md](factory-spec.md), [factory-security.md](factory-security.md), [factory-audit-2026-07-22.md](factory-audit-2026-07-22.md) (AR-1…AR-5), [D-14](../decisions.md#d-ids), [D-20](../decisions.md#d-ids), and the source those docs describe.
**Does not close:** [D-14](../decisions.md#d-ids). Mainnet still requires a third-party audit. The review says the same thing about itself.

Finding IDs `F-01`…`F-08` belong to the external review. They are not the July pre-deploy IDs `F-1`…`F-5`.

The July contracts index still pins an older Shadownet Factory, `KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW` (2026-07-28). This comparison is about the factory the review actually read.

---

## How to cite a later change

When a code or doc change is made because of this review, name the source in the same change’s docs (spec status, security update line, or the feature note). Use this shape:

```text
Source: external review 2026-12-05 (Jack, jtez.xyz), finding F-0N.
Prior decision: <AR-x / D-xx / spec section, or "none">.
This change: <what moved, and whether it reverses that decision>.
```

Do not mark a finding fixed in the external review file. Update the status table in this comparison, and the spec or security page if the behavior changed.

---

## Verdict

| ID | Review | Already decided here | Reading |
|----|--------|----------------------|---------|
| F-01 | High. Same token as burn and reward drains the deposit. | README states the rule. The wizard enforces it. The contract does not. | Real gap. Needs a new Factory. Same contract with a different token id must stay valid. |
| F-02 | High. UI blocks redeem during creator-close grace. | Spec and contract allow that redeem. UI and its tests treat any `ended_at` as closed. | **Fixed in the app (2026-12-13).** `creator-grace` allows redeem; `ended-grace` keeps AR-4 (redeem off). No new Factory. |
| F-03 | Medium. Creator can `withdraw` after natural-end grace. | **AR-3**, accepted for v1 (2026-07-28). | Same mechanism, higher severity. Changing the contract reverses AR-3. |
| F-04 | Medium. Global fee/grace/split apply to open campaigns. | Spec and `set_grace_period` say the global value applies immediately. | Documented design. A snapshot is a new product decision and a new Factory. |
| F-05 | Medium. Any FA2, no proof the deposit arrived. | **factory-security.md §3.3**, informational. Whitelist was optional. | Same risk. A whitelist changes “anyone can create.” |
| F-06 | Medium. A recipient that rejects tez blocks redeem. | **AR-5**, accepted for v1. Implicit-account creators. | Same mechanism. Pull-payment is the fix AR-5 declined. His weaker alternative is the v1 policy. |
| F-07 | Medium. Creator fee has no ceiling. | **D-20**. Floor is `redeem_fee_default`. The cap that exists is the platform surcharge. | The floor is intentional. A ceiling is a new number. His 50 XTZ example is not a project number. |
| F-08 | Medium, process. Contract tests are outside CI. | CI comment says so. The job already runs on `ubuntu-latest`. | Real process gap. No new Factory. |

Agree as defects against the current product: **F-01**, **F-08**. **F-02** is fixed in the app.

Treat as an existing decision, not a new bug: **F-03** (AR-3), **F-06** (AR-5).

Treat as design the spec already describes: **F-04**, **F-05**, **F-07**.

---

## Two closures, already specified

The contract header and [factory-spec.md §3.4](factory-spec.md#34-campaign-closure) define two different windows.

**Creator calls `withdraw`.** `ended_at` is set to now. Holders with credits may `redeem` while `credits_outstanding > 0` and `sp.now < ended_at + grace_period`. After that, `claim_expired` sends leftover committed rewards to `community_wallet`.

Proof in `redeem` (`contracts/src/factory.py`): if `ended_at` is set, the entrypoint requires outstanding credits and `sp.now < ended_at + grace_period`, or it fails with `CAMPAIGN_CLOSED`.

**`end_time` passes and nobody has withdrawn.** Redeem stops immediately. Holder credits are forfeit. The grace period is time for the creator to `withdraw`, or for anyone to call `claim_expired`. **AR-4** (accepted 2026-07-28) records this as policy: natural-end grace does not extend redeem.

The app uses one word for the wrong window. `getCampaignLifecycleStatus` returns `closed` as soon as `ended_at` is set, and returns `grace` only when `end_time` has passed and `ended_at` is still empty. `canRedeemInCampaign` is true only for `live`. So the label “Grace” sits on the window where redeem is already off (AR-4), and the window where redeem is still on (creator close) is labeled “Closed.”

---

## F-01 — Same token burned and rewarded

The README promises the rule the contract does not enforce. `README.md` says burn and reward may be different FA2 contracts, and that the reward token cannot also be in the burn list.

`create_and_deposit` builds `burn_amount_by_token_id` and rejects a duplicate `token_id` inside that list (`DUPLICATE_TOKEN_ID`). It then stores `reward_token_contract` and `reward_token_id` with no comparison against the burn map.

The wizard blocks the case only in the client. `rewardStepDisabledTokenIds` is the burn token id list when `burnContract === redeemContract`, and empty otherwise (`src/app/create/wizard/page.tsx`). `getWizardStepIssues` then reports “This token is selected for burn. Choose another reward.” A direct `create_and_deposit` skips that check.

The review’s cycle matches the accounting. `reward_amount = 2`, deposit 100, attacker starts with 1 edition: burn 1 / redeem 2, burn 2 / redeem 4, burn 4 / redeem 8. Attacker balance goes from 1 to 8. Factory reward balance goes from 100 to 86. With `reward_amount = 1`, one edition can be recycled until the deposit is gone. `total_max` and `per_address_max` bound one wallet. They do not bound many wallets.

The review’s assert is the one that matches the live use it describes: reject only when the reward contract equals the burn contract and the reward token id is a key of `burn_amount_by_token_id`. Same contract, different token id, stays valid. At review time the three live campaigns were in that safe shape. This note does not re-query TzKT; that sentence stays the reviewer’s observation from 2026-12-05.

Fixing it deploys a new Factory. Campaigns already on `KT19fWVnFfCWg78N4pQnTAfY1Dd9BAssfqHr` do not gain the check.

## F-02 — UI closes redeem on creator grace

The spec and the contract allow redeem after creator `withdraw`, inside grace. The client does not.

`getCampaignLifecycleStatus` returns `'closed'` when `ended_at` is set (`src/lib/campaign-lifecycle.ts`). `canRedeemInCampaign` requires status `'live'`. `hasRewardAvailable` in `use-burn-redeem-state.ts` uses that predicate, so `executeRedeem` never runs.

`campaign-lifecycle.test.ts` locks the current behavior: an `ended_at` of 2026-06-01 with `now` of 2026-06-15 expects `'closed'`. That fixture is also after a 3-day grace, so the test never asserts the window in which the contract still accepts redeem.

`startProcess` checks campaign mode, preview, selection, wallet, and reward stock. It does not read `ended_at` or the lifecycle status. A closed campaign can still reach a `burn_batch` signature that reverts with `CAMPAIGN_CLOSED`.

The chain does not confiscate credits at the moment of `withdraw`. A holder who calls `redeem` from an explorer during grace still receives the reward. A holder who trusts the disabled button misses the window. After grace, `claim_expired` sends the committed remainder to `community_wallet`. That is why this is a product loss on the factory that is already deployed, and why it does not need a new Factory.

The review’s `creator-grace` is the missing state (redeem on). The review’s `ended-grace` is today’s `grace` (redeem off, AR-4). Renaming today’s label away from “Grace” matches AR-4. It does not by itself turn redeem back on.

### Resolution (2026-12-13)

```text
Source: external review 2026-12-05 (Jack, jtez.xyz), finding F-02.
Prior decision: factory-spec §3.4 and AR-4. The contract already allowed redeem after creator withdraw. Natural-end grace does not extend redeem.
This change: the app follows those windows. It does not reverse AR-4. No new Factory.
```

`getCampaignLifecycleStatus` returns `creator-grace` when `ended_at` is set, `credits_outstanding > 0`, reward stock covers one redeem, and `now < ended_at + grace_period`. Redeem is on. Burn is off, including the burn button and `startProcess`, so a closed campaign does not reach a `burn_batch` signature. After that window the status is `closed`. Natural `end_time` with empty `ended_at` is `ended-grace`, label “Ended — creator cleanup”, redeem off. The on-chain grace period is read with `getGracePeriod`, falling back to the 3-day default while that view loads. Campaigns still inside the redeem window stay on the Active list.

## F-03 — Withdraw after natural-end grace

`withdraw` checks that the sender is the creator, that `ended_at` is empty, and that there is a withdrawable balance. It does not read `end_time`. After `end_time + grace_period`, if nobody has called `claim_expired`, the creator can still take the uncommitted balance. The two entrypoints race. The first one included wins.

That is **AR-3**, accepted for v1 on 2026-07-28, severity Low in the internal audit. The audit says a stricter window can be revisited in pre-mainnet hardening. The contracts index states the same decision: the creator can withdraw while the campaign is open, with no mandatory wait for `end_time`.

The review has a real hook in the wording, not in an unimplemented surprise. [factory-security.md §2.7](factory-security.md) says the creator may withdraw before `end_time + grace`, and otherwise `claim_expired` runs. The `withdraw` docstring also describes a grace in which the creator acts before `claim_expired`. The executable code and AR-3 do not enforce that deadline. [factory-spec.md §3.4](factory-spec.md#34-campaign-closure) says the creator has the grace period to withdraw and, if they do not, anyone may call `claim_expired`. It does not say `withdraw` fails after the deadline.

Keeping AR-3 means editing that security sentence so it describes the code. Shipping `WITHDRAW_WINDOW_CLOSED` means reversing AR-3. Both are coherent. Only the second is a contract change.

## F-04 — Global fee, grace, and split

`redeem` reads `self.data.grace_period`, `redeem_fee_default`, and the split ratios at call time. A campaign stores `redeem_fee` and `uses_custom_redeem_fee`. It does not store grace or the percentages.

`set_grace_period` documents the effect in the entrypoint itself: the new value applies immediately to open campaigns, bounded to 1–14 days. The spec says the same on that entrypoint. [factory-security.md §2.7](factory-security.md) says a grace change is global and not snapshotted.

Example with the shipped default. Grace is 3 days. `platform_wallet` sets it to 1 day. A campaign the creator closed 2 days ago, which still had a day of redeem left, starts failing with `CAMPAIGN_CLOSED`. Holders who already burned cannot renegotiate.

This is the single-key admin model the contract shipped. A per-campaign snapshot is a mainnet design change and a new Factory. It is not a regression against the spec. It weighs more if `platform_wallet` stays a single key. The July audit already noted the absence of a pause. The review’s P2 multisig item is the same theme.

## F-05 — Arbitrary FA2

[factory-security.md §3.3](factory-security.md) calls malicious or broken FA2 contracts an informational trust dependency and recommends documenting it, with an optional whitelist in the factory or in the docs. The whitelist was not built.

`create_and_deposit` calls `transfer` on the addresses in the parameters. It does not prove the reward tokens arrived. On Tezos the external call is queued. A `get_balance` in the same entrypoint, after `sp.transfer`, does not observe that transfer yet. The review’s warning against a same-transaction balance check matches the project’s own checks-effects-interactions notes. A later `activate_campaign` that reads `get_balance` is a different design.

The wizard lists objkt-indexed collections. The Factory is permissionless, and open create is the product.

The phantom-reward risk for a direct caller is the risk §3.3 already wrote down. An on-chain whitelist changes who may create. If create stays permissionless, the mitigation that matches the current decision is the one the review calls weaker: wizard limited to known collections, a warning off-list, and §3.3 left as the contract’s actual boundary.

## F-06 — Fee recipient rejects tez

`redeem` sends tez with `sp.send` to `community_wallet`, to `campaign.creator` when the fee is custom, and to `platform_wallet`. A creator contract with no default entrypoint makes the whole redeem revert. Credits then sit until grace ends.

That is **AR-5**, accepted for v1, severity Low. v1 policy: `platform_wallet` and `community_wallet` are the operator’s job; creators use a normal wallet that accepts tez; creating from an explorer with a rejecting contract is unsupported, and redeem failure is expected.

The review’s weaker alternative is that policy. Pull-payment (`pending_fees` plus `withdraw_fees`) is the contract change AR-5 declined. The vector is real. The severity is the disagreement. Reopening it is a decision to reverse AR-5, not a finding the July audit missed.

## F-07 — Creator fee has no ceiling

**D-20** and `create_and_deposit` require `redeem_fee == 0` or `redeem_fee >= redeem_fee_default` (`REDEEM_FEE_BELOW_DEFAULT`). The platform surcharge is capped at 25% and, in mutez, at `redeem_fee_default`. The creator fee has no maximum. A fee of 1000 XTZ passes if the default is 5 XTZ.

The wizard rejects a custom fee below the default (`Custom creator fee must be at least N XTZ`). It has no matching ceiling. The review says the confirmation screen shows the cost. That matches the shipped control: the signer sees the amount.

`MAX_REDEEM_FEE = 50 XTZ` in the review is an example, not a number this project chose. A protocol cap needs a product number and a new Factory. A stronger confirmation in the UI does not stop an explorer caller.

## F-08 — Contract tests outside CI

`.github/workflows/ci.yml` runs on `ubuntu-latest` and then comments that SmartPy tests are omitted because compilation requires WSL/Ubuntu. The job is already Ubuntu. The repository rule is to compile under Ubuntu because SmartPy does not run on Windows. A pinned `smartpy-tezos` job on `ubuntu-latest` fits that rule.

The README requires Node.js 22+ because of Taquito 25.2. The workflow sets Node 20.

The F-01 regression belongs in that job. Without it, CI stays green on the recycle case. This item does not need a new Factory.

---

## Below Medium

Still present when this note was written (2026-12-13):

| Review item | Where it still is |
|-------------|-------------------|
| Debug ingest to `127.0.0.1:7477` | `src/hooks/use-lcd-panel-fit.ts` |
| New campaign id taken from the last 50 ids | `createAndDeposit` in `src/lib/factory.ts`. The contract already emits `CampaignCreated`. |
| In-memory limiter keyed by the first `x-forwarded-for` | `src/lib/api-protection.ts`. [api-routes.md](../../reference/api-routes.md) documents a per-IP limit on Objkt proxy routes. It does not say `/api/admin/revenue` and `/api/admin/leaderboard` are public on purpose. |
| `npm audit` counts | Left as the reviewer’s 2026-12-05 observation. Not re-run for this note. |

---

## What not to bundle

The review’s P0 order is the one that matches defects against the current product: F-02 on the app (fixed 2026-12-13), F-01 on the next Factory with a regression test, F-08 in CI.

The review’s closing line says not to use this Factory on mainnet without fixing F-01 through F-07. That sentence bundles defects, accepted decisions, and design preferences. Split them when deciding what to build:

| Change | Kind |
|--------|------|
| F-02 lifecycle | Fixed in the app (2026-12-13). Current Factory. |
| F-01 same-token check | Fix on the next Factory. Keep same-contract / different-token-id. |
| F-08 CI | Process. Include the F-01 test. |
| F-03 withdraw deadline | Reverses AR-3. |
| F-06 pull-payment | Reverses AR-5. The UI-only alternative is already v1. |
| F-04 snapshot | New design. Spec currently says global and immediate. |
| F-05 whitelist | New design. §3.3 left it optional. |
| F-07 fee ceiling | New product number. D-20 set a floor. |

Before any of those contract decisions, the §2.7 sentence in `factory-security.md` should be brought in line with AR-3, or AR-3 should be explicitly reversed. As written, that sentence is the policy the review cites, and the code does not implement it.

---

*Burn-to-Redeem Tezos — comparison note · 2026-12-13*
