# Burn-to-Redeem Tezos Smart Contract 
**Audit Report v2.0**
*Date: 2026-02-26*

## 1. Executive Summary
This document constitutes the second code audit iteration for the `Burn-to-RedeemTezos` smart contract (`factory.py`). The primary objective of this review was to verify the implementation and completeness of the fixes applied following the v1.0 audit report, and to search for any secondary vulnerabilities introduced during the patching process.

The smart contract has undergone significant structural hardening, significantly improving state tracking for reward credits, fee handling logic, and mitigating critical denial-of-service and double-spend vectors.

**Status:** ALL critical, high, and medium severity findings from v1.0 have been successfully resolved. The code adheres strictly to the Checks-Effects-Interactions pattern for Tezos.

---

## 2. Status of Previous Findings (v1.0)

### Critical Vulerabilities
- **[C-1] Double Counting of Locked Tokens via Storage Collisions:** 
  **Status: RESOLVED.** The `locked_tokens` storage structure was refactored from a simple `nat` mapping to a precise composite key `(contract_address, token_id)`. The double-spending vector has been completely eliminated.

### High Vulnerabilities
- **[H-1] Pending Credits Lost and Unredeemable on Campaign Close:**
  **Status: RESOLVED.** The introduction of the `total_credits_outstanding` counter explicitly tracks unredeemed burned tokens. The `withdraw` entrypoint now correctly calculates `available_to_withdraw` by retaining committed rewards within the contract until explicitly redeemed or claimed.
- **[H-2] Denial of Service on Withdraw Restricting Valid Redeems:**
  **Status: RESOLVED.** The conditional flag blocking redeems after withdrawals has been removed. Users can seamlessly `redeem` their valid credits indefinitely even if the creator has withdrawn uncommitted excess balance.

### Medium Vulnerabilities
- **[M-1] Unbounded Loop in `burn_batch` Risking Out-of-Gas:**
  **Status: RESOLVED.** Added a hard limit (`len(params.burn_token_ids) <= 20`), directly mitigating the vector for gas limit exhaustion attacks.
- **[M-2] Redeem Fee Evasion / Underpayment:**
  **Status: RESOLVED.** An `assert sp.amount == campaign.redeem_fee` guarantees literal exact payment per transaction.
- **[M-3] Creator Withdraw Circumvents Campaign Schedule:**
  **Status: RESOLVED.** Explicitly implemented `params.start_time` and `params.end_time` logic with strong isolation checks in all mutating entrypoints.
- **[M-4] Uncommitted Balance Accounting Edge Case:**
  **Status: RESOLVED.** Correctly resolved alongside H-1.
- **[M-5] Reward Deposit Not Multiple of Reward Amount Resulting in Trapped Tez/Tokens:**
  **Status: RESOLVED.** A modular arithmetic check (`assert params.reward_deposit % params.reward_amount == 0`) was added to `create_and_deposit`, preventing fractional logic failures downstream.

### Low / Informational Vulnerabilities
- **[L-1] Hardcoded Burn Address Duplication:** 
  **Status: RESOLVED.** Consolidated into a single `BURN_ADDRESS` constant to prevent typos and ensure maintainability.
- **[L-2] Inconsistent Fee Split Bounds Verification:**
  **Status: CLOSED / RESOLVED.** A semantic rename from `redeem_fee_min` to `redeem_fee_default` successfully addressed parser ambiguity. The existing bounds (allowing 0% allocations) are an intentional platform choice.
- **[L-3] Omission of On-Chain Indexer Emissions:**
  **Status: RESOLVED.** `sp.emit` functions correctly trace key lifecycle moments (`CampaignCreated`, `TokensBurned`, `Redeemed`, `Withdrawn`).
- **[L-4] Tautological Assert on Unsigned Value:**
  **Status: RESOLVED.** Removed the explicitly meaningless non-negative check for the Tezos `mutez` types.
- **[L-5] `next_campaign_id` Unbounded Integer Growth:**
  **Status: INFORMATIONAL.** As Tezos uses infinite-precision integers (`nat`), an overflow is impossible contextually.
- **[L-6] Insufficient Coverage over Fee Remainder Logic:**
  **Status: RESOLVED.** Added explicit tests targeting rounding loss (dust traps). Exhaustive testing proved all remainders securely return to the platform wallet.

---

## 3. Second-Pass Architectural Review

Upon reinspecting the heavily refactored contract architecture, the following pillars have been successfully verified:

1. **Re-entrancy Protection:** As Michelson natively runs secondary operations sequentially via the execution queue rather than inline execution stacks, native re-entrancy vectors are extremely limited. The contract correctly finalizes state updates explicitly prior to initiating any `_fa2_transfer` or `sp.send` operations.
2. **Access Control Consistency:** Explicit `sp.sender == campaign.creator` assertions adequately guard ownership scopes (e.g., withdrawals and early claims).
3. **Grace Period Calculations:** The 3-day (`GRACE_PERIOD`) lag before community extraction is correctly enforced via `sp.now >= campaign.end_time.unwrap_some() + 259200`. No early claims are mathematically possible.
4. **Dust Tez / Rounding Logic:** Truncations triggered by `sp.split_tokens` naturally drop fractional amounts. `factory.py` has been explicitly audited to append the remainder scalar back to the target wallet logic correctly, meaning zero mutez are indefinitely trapped by fractional loss over heavy utilization loads.

## 4. Final Conclusion

The `BurnToRedeemFactory` contract currently showcases high maturity, resilience, and strict functional adherence. The code is clean, transparent, appropriately tested via unit frameworks, and structurally sound against known Tezos operational limitations.

**Recommendation:** Proceed with Testnet deployment and finalize integration testing routines with frontend indexers (leveraging the newly added `sp.emit` signatures). No further protocol-level vulnerabilities have been detected.
