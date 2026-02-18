# Set platform fee

After deploying the Factory on Shadownet (or another network), you can set or change the platform fee (in mutez) using the admin script.

## Prerequisites

- Factory already deployed; address in `NEXT_PUBLIC_FACTORY_ADDRESS` or `FACTORY_ADDRESS`.
- `.env` (or `.env.local`) with `DEPLOYER_PRIVATE_KEY` (or the key of the current `platform_wallet` admin).

## Usage

From the project root:

```bash
node scripts/set-platform-fee.js <fee_in_tez>
```

Example (5 tez):

```bash
node scripts/set-platform-fee.js 5
```

The script sends a transaction to the Factory’s `set_platform_fee` entrypoint. Only the current `platform_wallet` (admin) can call it.

## Reference

- Contract: [Factory — Specification](../architecture/contracts/factory-spec.md)
- Security: [Factory — Security](../architecture/contracts/factory-security.md) (admin-only entrypoints)

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
