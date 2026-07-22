# Factory rigorous audit — 2026-07-22

**Status:** Open — findings recorded; no code change yet. **AR-1 / AR-2** are the material items.  
**Subject:** `contracts/src/factory.py` (current tree; post H-1/H-3/H-4 + RA-1/RA-2/RA-3)  
**Scope:** Correctness of credit/reward accounting, closure & grace policy, access control, CEI / reentrancy, FA2 handling, tez fee paths. Source read end-to-end, **documentation intentionally ignored** for this pass.  
**Related:** [factory-spec.md](factory-spec.md), [factory-security.md](factory-security.md), [factory-pre-deploy-audit-2026-07-20.md](factory-pre-deploy-audit-2026-07-20.md), [hygiene backlog](factory-hygiene-optimization-backlog-2026-07-20.md), [ADR-007](../decisions.md#adr-007), [D-14](../decisions.md#d-ids)  
**Auditor note:** Point-in-time review of undeployed source. Does **not** replace a third-party mainnet audit. This report is historical; do not rewrite it to match later fixes — track fixes by updating each finding's Status line.

---

## 1. Executive summary

The contract is well structured: checks-effects-interactions on every money path, exact tez fees, two-step `platform_wallet` transfer, `locked_tokens` custody accounting, and `sp.as_nat(..., error=...)` on all subtractions. No fund theft, auth bypass, or exploitable underflow was found.

The weak spot is **credit issuance vs redeem capacity**: `burn_batch` mints credits without checking them against `per_address_max` / `total_max` / actual `reward_balance`, so users can burn NFTs for credits they will never be able to redeem. The earlier RA-1 "Strict" guard only catches burns **after** the wallet has already redeemed to the cap, which is not the common flow.

| Area | Verdict |
|------|---------|
| Access control (`platform_wallet`, two-step, creator) | Solid |
| CEI / reentrancy (Tezos queued ops) | Solid |
| `locked_tokens` invariant (create/redeem/withdraw/claim) | Solid — no underflow path found |
| Tez fee exactness + split remainder | Solid |
| Credit issuance vs redeemable capacity | **Weak (AR-1, AR-2)** |
| Closure / grace symmetry | Intentional forfeit, but grace on natural end is inert (AR-4) |
| Fee-send liveness | Creator-controlled DoS possible (AR-5) |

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

**Status:** Open

`burn_batch` gates only on quantity **already redeemed**:

```583:591:contracts/src/factory.py
            # Reject if wallet already hit per_address_max (would mint irredeemable credits)
            key = sp.record(campaign_id=campaign_id, address=sp.sender)
            if campaign.per_address_max > 0:
                user_redeem_quantity = self.data.redeem_quantity_by_user.get(
                    key, default=sp.nat(0)
                )
                assert (
                    user_redeem_quantity < campaign.per_address_max
                ), "PER_ADDRESS_MAX_REACHED"
```

`redeem_quantity_by_user` is incremented only in `redeem` (line 746). In the normal flow (burn first, redeem later) it stays `0`, so `0 < per_address_max` passes on every burn.

**Repro:** `per_address_max = 5`, `credits_per_redeem = 1`. User calls `burn_batch` repeatedly and accumulates 100 credits (no redeem yet). Then redeems 5 (cap hit at 721-726). The remaining 95 credits — and the NFTs burned for them — are permanently stranded.

`total_max` has the same shape: `burn_batch` only checks `redeem_quantity_total < total_max` (573-576), so total credits issued can far exceed campaign capacity.

**Suggested direction (not implemented):** gate issuance against pending + redeemed vs the cap, e.g.
`redeem_quantity_by_user + floor((pending_credits + new_credits) / credits_per_redeem) <= per_address_max` (and analogous for `total_max`). Requires reading the user's current credits inside `burn_batch`.

### AR-2 — Medium — `burn_batch` checks one reward unit but credits many (global over-crediting)

**Status:** Open

```578:581:contracts/src/factory.py
            # Reject if no reward available
            assert (
                campaign.reward_balance >= campaign.reward_amount
            ), "NO_REWARD_AVAILABLE"
```

A single available reward unit is enough to grant `total_credits` worth many units. `credits_outstanding` grows without backing. Consequences:

- Late redeemers hit `REWARD_EXHAUSTED` (733) and lose the NFTs they burned (first-come-first-served).
- Side effect on `withdraw`: if `credits_outstanding` is large, `committed` can exceed `reward_balance`, so `sp.as_nat(reward_balance - committed, error="CREDITS_EXCEED_BALANCE")` (866-868) reverts and the creator cannot early-close.

May be an accepted best-effort model, but today there is no on-chain warning or cap. AR-1 + AR-2 together are the most fragile part of the contract.

### AR-3 — Low — `withdraw` has no time check

**Status:** Open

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

`withdraw` only requires `ended_at == None`. Since `ended_at` becomes `Some` only via a balance-zeroing `redeem`, another `withdraw`, or `claim_expired`, the creator can withdraw at any time (before start, long after `end_time`) as long as nobody has called `claim_expired`. It also sets `ended_at = now`, reopening a fresh redeem grace window even past `end_time`. Not theft (it is the creator's own reward), but it contradicts the "forfeit at end_time" policy and relies on a race with `claim_expired`. Consider an explicit time/window assert.

### AR-4 — Low — Grace on natural end is inert for holders

**Status:** Open (matches stated policy; conceptual note)

On natural end (`ended_at == None`, past `end_time`), redeem is already blocked:

```710:714:contracts/src/factory.py
                match campaign.end_time:
                    case Some(end):
                        assert sp.now < end, "CAMPAIGN_ENDED"
                    case None:
                        pass
```

`claim_expired` only unlocks after `end_time + grace` (934-941). So in `[end_time, end_time + grace)` nobody can redeem and nobody can clean up — the grace only delays the community transfer. Grace benefits holders **only** in the creator-`withdraw` path (redeem branch 697-702). The file header (line 24) states forfeit-at-end is intentional, so code matches policy; flagged as a conceptual inconsistency, not a bug.

### AR-5 — Low — Redeem liveness DoS via a fee recipient that rejects tez

**Status:** Open

```771:790:contracts/src/factory.py
            if campaign.redeem_fee > sp.mutez(0):
                fee = campaign.redeem_fee
                if campaign.uses_custom_redeem_fee:
                    ...
                    if to_creator > sp.mutez(0):
                        sp.send(campaign.creator, to_creator)
```

If `campaign.creator` (custom-fee path) is a contract that rejects tez, every `redeem` for that campaign reverts, blocking redeem for all users. Same reasoning applies to `community_wallet` / `platform_wallet` (platform-controlled). Low severity (creator's own campaign), but a pull-payment or failure-tolerant send would remove the footgun.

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

- Burn beyond `per_address_max * credits_per_redeem` **without redeeming first**; assert credits get stranded (AR-1).
- Multiple users burning until `credits_outstanding` exceeds reward capacity; assert a late `redeem` fails `REWARD_EXHAUSTED` (AR-2).
- `withdraw` called well after `end_time` with no prior `claim_expired`; assert it succeeds and reopens grace (AR-3).

---

## 7. Relationship to prior audits

| Document | Relationship |
|----------|--------------|
| [factory-pre-deploy-audit-2026-07-20.md](factory-pre-deploy-audit-2026-07-20.md) | F-1…F-6 correctness / closure gate — this pass re-examines the same code independently |
| [hygiene backlog + RA addendum](factory-hygiene-optimization-backlog-2026-07-20.md) | AR-1 shows the RA-1 "Strict" fix is **incomplete** for the burn-before-redeem flow |
| [contracts/audit/](../../../contracts/audit/) | Historical; not current-ABI truth |

---

*Burn-to-Redeem Tezos — Factory rigorous audit · 2026-07-22*
