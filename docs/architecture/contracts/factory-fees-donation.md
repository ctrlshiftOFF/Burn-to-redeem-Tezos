# Factory contract — Fee and donation options

Design document for tez charged when creating a campaign: fixed fee, optional donation, split with community wallet, and excess handling.

**References:** [Contract specification](factory-spec.md) · [Security](factory-security.md)

> **Scope note:** this document covers the **creation fee** (`platform_fee`, paid once by the creator). For the **redeem fee** (paid by collectors on each `redeem` call) and its planned stacked toll + creator fee model, see [redeem-fee-stacking-and-batch.md](../../updates/redeem-fee-stacking-and-batch.md).

---

## 1. Current situation

- **Storage:** `platform_fee` (mutez), `platform_wallet`, `community_wallet`. Fee and admin are changeable via `set_platform_fee` and `set_platform_wallet` (only current admin).
- **create_and_deposit(params):** Atomic campaign creation. Requires `sp.amount == platform_fee` (exact fee); sends `platform_fee` to `platform_wallet`; validates and deposits reward tokens in a single transaction.
- **Excess tez:** Resolved. The contract rejects amounts different from `platform_fee` with `WRONG_FEE_AMOUNT`. Entrypoint **`withdraw_excess_tez`** (admin) allows withdrawing tez that might be stuck otherwise.
- **View `get_platform_fee`:** Implemented. The UI reads the fee at runtime before building the transaction.

---

## 2. Options for excess tez (keeping fixed fee)

When the creator sends **more** than `platform_fee`:

| Option | Behaviour | Pros / cons |
|--------|------------|--------------|
| **A) Refund** | After sending `platform_fee` to the platform, compute `excess = sp.amount - platform_fee` and send excess back to `sp.sender`. | Nothing stuck; user does not lose tez by mistake. |
| **B) Exact amount** | `assert sp.amount == platform_fee`; reject with "WRONG_FEE_AMOUNT" if different. | Simple contract; does not accept “donation” in this tx. UI should build the tx with exact value (e.g. from view). |
| **C) Donation in contract** | Leave as is; excess stays in the contract. Document as “donation”. Optionally later: entrypoint for admin to withdraw contract balance to `platform_wallet`. | Simple for now; tez stuck until withdrawal entrypoint exists. |
| **D) Donation to platform** | Send `platform_fee` to `platform_wallet`; if `sp.amount > platform_fee`, also send `(sp.amount - platform_fee)` to `platform_wallet`. | All sent tez goes to the platform; excess = explicit donation. |

---

## 3. UI and contract: how the UI knows the fee

- **Problem:** The fee is in storage; the UI needs the value to build the `create_and_deposit` transaction with the correct `amount`.
- **Recommended solution:** Add a **view** on the contract, e.g. `get_platform_fee()`, that returns `self.data.platform_fee`.
- The UI calls this view before building the transaction and uses the returned value as `amount`. Temporary alternative: configure the value in the front (e.g. `.env`) until the view exists.

---

## 4. Changing fee and admin — implemented

- **set_platform_fee(new_fee):** Entrypoint restricted to `platform_wallet`. Admin can change the fee at any time, without redeploy.
- **set_platform_wallet(new_wallet):** Entrypoint restricted to the current address in `platform_wallet`. Allows transferring the admin role (e.g. to multisig or another wallet).

---

## 5. “Donation only” model (no fixed fee)

- **Remove** the concept of minimum fee: no `platform_fee`; the contract accepts `sp.amount >= 0`.
- **UI:** Single field for the creator: “Tez amount when creating campaign (optional)” — can be 0.
- **Contract:** Receives `sp.amount` and **splits** between platform and community according to a percentage in storage.
- **Storage:** Instead of `platform_fee`, use e.g. `platform_per_thousand` (nat 0–1000). E.g. 800 = 80% to `platform_wallet`, 20% to `community_wallet`.

---

## 6. “Fixed fee + optional donation” model

- **Keep** `platform_fee`: minimum required (e.g. 1 tez).
- **Donation:** Everything the creator sends beyond the fee is “donation” and can be split between platform and community.
- **Storage:** `platform_fee`, `platform_wallet`, `community_wallet`, and **platform_per_thousand** (percentage of **donation** to platform; rest to community).
- **Logic in create_and_deposit:** Fee goes 100% to `platform_wallet`; excess is split by `platform_per_thousand`.

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-08-02*
