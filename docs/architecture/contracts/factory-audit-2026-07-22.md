# Factory rigorous audit — 2026-07-22

**Status:** Open — **AR-1 / AR-2 Fixed** (2026-07-28); **AR-3 / AR-4 / AR-5 Accepted for v1** (2026-07-28). **Shadownet Factory redeployed 2026-07-28:** `KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW`.  
**Subject:** `contracts/src/factory.py` (current tree; post H-1/H-3/H-4 + RA-1/RA-2/RA-3)  
**Scope:** Correctness of credit/reward accounting, closure & grace policy, access control, CEI / reentrancy, FA2 handling, tez fee paths. Source read end-to-end, **documentation intentionally ignored** for this pass.  
**Related:** [factory-spec.md](factory-spec.md), [factory-security.md](factory-security.md), [factory-pre-deploy-audit-2026-07-20.md](factory-pre-deploy-audit-2026-07-20.md), [hygiene backlog](factory-hygiene-optimization-backlog-2026-07-20.md), [ADR-007](../decisions.md#adr-007), [D-14](../decisions.md#d-ids)  
**Auditor note:** Point-in-time review of undeployed source. Does **not** replace a third-party mainnet audit. This report is historical; do not rewrite it to match later fixes — track fixes by updating each finding's Status line.

---

## 1. Executive summary

The contract is well structured: checks-effects-interactions on every money path, exact tez fees, two-step `platform_wallet` transfer, `locked_tokens` custody accounting, and `sp.as_nat(..., error=...)` on all subtractions. No fund theft, auth bypass, or exploitable underflow was found.

Credit issuance vs redeem capacity was the weak spot at review time. **AR-1** and **AR-2** are now fixed in source: `burn_batch` gates pending + new credits against redeem-slot caps and requires `floor((outstanding+new)/cpr) × reward_amount <= reward_balance` so irreversible burns cannot mint unbacked credits.

| Area | Verdict |
|------|---------|
| Access control (`platform_wallet`, two-step, creator) | Solid |
| CEI / reentrancy (Tezos queued ops) | Solid |
| `locked_tokens` invariant (create/redeem/withdraw/claim) | Solid — no underflow path found |
| Tez fee exactness + split remainder | Solid |
| Credit issuance vs redeem caps (`per_address_max` / `total_max`) | **Fixed (AR-1, 2026-07-28)** |
| Credit issuance vs `reward_balance` backing | **Fixed (AR-2, 2026-07-28)** |
| Closure / grace symmetry | **Accepted (AR-4)** — natural-end forfeit; grace is creator-only |
| Fee-send liveness | **Accepted (AR-5)** — fee recipients must accept tez |

---

## 2. Method

Read `contracts/src/factory.py` in full (types, `__init__`, private helpers, all entrypoints, views). Traced invariants by hand:

- `credits_outstanding == Σ redeem_credits_by_user` for the campaign.
- `locked_tokens[(contract,token_id)] == Σ reward_balance` across campaigns sharing that reward token.
- Redeem-capacity accounting across `burn_batch` / `redeem` / `withdraw` / `claim_expired`.

No node/gas benchmarking, no formal verification, no app ABI wiring in scope.

---

## 3. Findings

Severity: **High** = funds/credits lost or invariant broken under realistic use; **Medium** = incorrect economics / DoS under plausible params; **Low** = liveness/hygiene; **Info** = design note.

### AR-1 — Medium — Irredeemable credits are still mintable (RA-1 guard is incomplete)

**Status:** Fixed (2026-07-28)

**Original issue:** `burn_batch` gated only on quantity **already redeemed**, so burn-before-redeem could mint credits past `per_address_max` / `total_max`.

**Fix:** After computing `total_credits`, `burn_batch` asserts redeem-slot budgets:

```text
redeem_quantity_by_user + floor((pending + new) / credits_per_redeem) <= per_address_max
redeem_quantity_total + floor((credits_outstanding + new) / credits_per_redeem) <= total_max
```

(when those caps are `> 0`). Tests: `test_burn_blocked_before_redeem_when_pending_hits_per_address_max`, `test_burn_blocked_before_redeem_when_pending_hits_total_max`, `test_burn_per_address_max_with_credits_per_redeem_gt_1`.

### AR-2 — Medium — `burn_batch` checks one reward unit but credits many (global over-crediting)

**Status:** Fixed (2026-07-28)

**Original issue:** A single available reward unit was enough to mint many credits; late redeemers could hit `REWARD_EXHAUSTED` after irreversible burns, and over-credit could block creator `withdraw` (`CREDITS_EXCEED_BALANCE`).

**Fix (product: every full redeem unit implied by credits must be backed):** after computing `total_credits`, `burn_batch` asserts:

```text
floor((credits_outstanding + new) / credits_per_redeem) × reward_amount
  <= reward_balance
```

(still also requires `reward_balance >= reward_amount` so half-credits cannot accumulate on an empty pool). Error: `NO_REWARD_AVAILABLE`. Tests: `test_burn_blocked_when_credits_exceed_reward_capacity`, `test_burn_reward_backing_with_credits_per_redeem_gt_1`.

### AR-3 — Low — `withdraw` has no time check

**Status:** Accepted for v1 (2026-07-28)

```825:839:contracts/src/factory.py
            sp.cast(params, t_withdraw_params)

            campaign = self.data.campaigns.get(
                params.campaign_id, error="CAMPAIGN_NOT_FOUND"
            )

            match campaign.ended_at:
                case Some(_):
                    assert False, "CAMPAIGN_ALREADY_CLOSED"
                case None:
                    pass

            assert sp.sender == campaign.creator, "NOT_CREATOR"
            assert campaign.reward_balance > 0, "NO_BALANCE"
```

`withdraw` only requires `ended_at == None`. The creator can withdraw at any time while the campaign is still open (including after `end_time` if `claim_expired` has not run yet).

**v1 decision:** accepted as intentional. When `end_time = None`, the campaign ends when reward stock is exhausted or the creator withdraws. When `end_time` is set, keep current behavior for v1; stricter time windows can be revisited in pre-mainnet hardening if needed.

### AR-4 — Low — Grace on natural end is inert for holders

**Status:** Accepted for v1 (2026-07-28) — policy-consistent

On natural end (`ended_at == None`, past `end_time`), redeem is already blocked:

```710:714:contracts/src/factory.py
                match campaign.end_time:
                    case Some(end):
                        assert sp.now < end, "CAMPAIGN_ENDED"
                    case None:
                        pass
```

`claim_expired` only unlocks after `end_time + grace` (934-941). So in `[end_time, end_time + grace)` nobody can redeem and nobody can clean up — the grace only delays the community transfer. Grace benefits holders **only** in the creator-`withdraw` path (redeem branch 697-702). The file header (line 24) states forfeit-at-end is intentional, so code matches policy; flagged as a conceptual inconsistency, not a bug.

**v1 decision:** keep this behavior. Product policy is explicit: once `end_time` is reached, redeem is over; the natural-end `grace_period` is for creator cleanup before `claim_expired`, not for late holder redeem.

### AR-5 — Low — Redeem liveness DoS via a fee recipient that rejects tez

**Status:** Accepted for v1 (2026-07-28) — operational constraint

```771:790:contracts/src/factory.py
            if campaign.redeem_fee > sp.mutez(0):
                fee = campaign.redeem_fee
                if campaign.uses_custom_redeem_fee:
                    ...
                    if to_creator > sp.mutez(0):
                        sp.send(campaign.creator, to_creator)
```

If `campaign.creator` (custom-fee path) is a contract that rejects tez, every `redeem` for that campaign reverts, blocking redeem for all users. Same reasoning applies to `community_wallet` / `platform_wallet` (platform-controlled).

**v1 decision:** no contract change. Fee recipients **must accept tez**:

- `platform_wallet` and `community_wallet` — operator responsibility at originate / admin config.
- `campaign.creator` — UI creators connect with a normal wallet (`tz1`) that accepts tez. Creating via an explorer with a contract address that rejects tez is unsupported; redeem will fail and that is expected.

---

## 4. What looks solid (do not "fix")

| Area | Note |
|------|------|
| CEI / reentrancy | Effects before interactions everywhere; Tezos `sp.transfer` are queued ops (no synchronous callback), pull→forward in burn is FIFO-safe |
| `locked_tokens` invariant | `+deposit` on create, `-out` on redeem/withdraw/claim, all guarded by `sp.as_nat(..., error=...)`; no underflow path found |
| Access control | All `set_*` / `recover_*` / `propose_*` assert `sp.sender == platform_wallet`; two-step wallet transfer correct |
| Tez fees | Exact-amount asserts; custom split remainder routed to platform (no dust loss) |
| `credits_outstanding` underflow | User credits `>= needed` and are a subset of the total, so the subtraction is always safe |
| Deposit integrity | `>= reward_amount` and multiple-of-`reward_amount` enforced |
| Duplicate token ids | Rejected on both create (`DUPLICATE_TOKEN_ID`) and burn (`DUPLICATE_TOKEN_ID_IN_BATCH`) |

---

## 5. Info / limitations

- **No pause / kill switch:** platform can tune caps/fees but cannot freeze `create` / `burn` / `redeem` during an incident.
- **`recover_tokens` depends on the FA2 `get_balance` on-chain view** (1161-1166); collections that do not expose it cannot be recovered.
- **`_fa2_transfer_many` builds `txs` via `sp.cons`** (reversed order) — irrelevant to correctness.

---

## 6. Suggested test additions

- Burn beyond `per_address_max * credits_per_redeem` **without redeeming first**; assert burn fails with `PER_ADDRESS_MAX_REACHED` (AR-1) — **covered**.
- Burn until outstanding redeem units exceed `reward_balance`; assert `NO_REWARD_AVAILABLE` (AR-2) — **covered**.
- `withdraw` called well after `end_time` with no prior `claim_expired`; assert it succeeds and reopens grace (AR-3).

---

## 7. Relationship to prior audits

| Document | Relationship |
|----------|--------------|
| [factory-pre-deploy-audit-2026-07-20.md](factory-pre-deploy-audit-2026-07-20.md) | F-1…F-6 correctness / closure gate — this pass re-examines the same code independently |
| [hygiene backlog + RA addendum](factory-hygiene-optimization-backlog-2026-07-20.md) | RA-1/RA-2/RA-3 came from the first re-audit pass; AR-1/AR-2 are now closed by the 2026-07-28 follow-up fixes |
| [contracts/audit/](../../../contracts/audit/) | Historical; not current-ABI truth |

---

*Burn-to-Redeem Tezos — Factory rigorous audit · 2026-07-22*
