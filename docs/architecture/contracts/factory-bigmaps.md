# Nested big_maps and `unexpected_lazy_storage` error

**Note:** This issue was resolved in the current contract (storage flattened with global big_maps). The document is kept as technical reference and history.

---

## Problem

Deploying the Factory on Shadownet failed with:

```
(permanent) proto.024-PtTALLiN.michelson_v1.unexpected_lazy_storage
```

**Cause:** On Tezos, a value inside a `big_map` **cannot** contain another `big_map` (or `sapling_state`). Our storage had:

- `campaigns : big_map(nat, campaign)`
- Each `campaign` contained `redeem_credits_per_address : big_map(address, nat)` and `redeems_per_address : big_map(address, nat)`

That is **big_maps inside big_maps**, which the protocol rejects.

## Solution: flatten storage

Instead of storing the two per-address maps **inside** each campaign, use **global big_maps** whose key includes `campaign_id`:

| Previous (invalid) | Proposed |
|--------------------|----------|
| `campaigns[id].redeem_credits_per_address : big_map(address, nat)` | `redeem_credits_by_user : big_map((nat, address), nat)` with key `(campaign_id, address)` |
| `campaigns[id].redeems_per_address : big_map(address, nat)` | `redeem_quantity_by_user : big_map((nat, address), nat)` with key `(campaign_id, address)` |

The `campaign` type then has only “normal” types (no lazy storage): `creator`, `burn_token_contract`, `burn_amount_by_token_id`, `credits_per_redeem`, `redeem_fee`, `uses_custom_redeem_fee`, etc., and **no** `redeem_credits_per_address` or `redeems_per_address`. (A former `burn_token_ids` list was removed; ids are the map keys.)

- **Factory storage:**  
  - `campaigns : big_map(nat, campaign)` (campaign without big_maps)  
  - `redeem_credits_by_user : big_map((nat, address), nat)`  
  - `redeem_quantity_by_user : big_map((nat, address), nat)`  
  - `next_campaign_id`, `platform_fee`, `platform_wallet` as before.

- **Logic:** Everywhere that used `campaign.redeem_credits_per_address.get(sender)` or `campaign.redeems_per_address.get(sender)`, use `redeem_credits_by_user.get((campaign_id, sender))` and `redeem_quantity_by_user.get((campaign_id, sender))`; same for writes.

After this refactor, the contract no longer uses nested big_maps and deploy should succeed (with adequate gas/storage limits).

## References

- [Tezos Stack Exchange: unexpected_lazy_storage](https://tezos.stackexchange.com/questions/4036/originating-a-contract-fails-with-unexpected-lazy-storage-only-when-exception)
- Factory specification: [factory-spec.md](factory-spec.md)

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
