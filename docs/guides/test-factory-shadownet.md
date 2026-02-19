# Test the factory on Shadownet (e2e)

This guide describes how to **test the Factory contract** on Shadownet end-to-end: create campaign (create_and_deposit), burn a token, and redeem.

## Goal

Validate that the deployed factory accepts:

1. **create_and_deposit(params)** — atomic campaign creation with reward deposit and platform fee.
2. **burn** — user “burns” a token (sends to factory; factory forwards to burn address and grants 1 redeem credit).
3. **redeem** — user redeems the reward using the credit from the burn.

The test script uses the **same key** as creator and as user (deployer), and a **test FA2 token** originated by the script (or an existing token if `FA2_TOKEN_ADDRESS` is set).

## Prerequisites

- **Factory already deployed** on Shadownet (address in `NEXT_PUBLIC_FACTORY_ADDRESS` or `FACTORY_ADDRESS` in `.env`).
- **Key with tez** (`DEPLOYER_PRIVATE_KEY` in `.env`).
- **Compiled FA2 test token** (required if not using an existing token):
  - In **WSL** (or environment where SmartPy runs):  
    `cd contracts && SMARTPY_OUTPUT_DIR=./output python deploy/deploy_fa2.py`  
  - You must have `contracts/output/fa2_deploy/step_001_cont_0_contract.json` and `step_001_cont_0_storage.json`.

## Run the test

From project root:

```bash
npm run test:factory
```

Or:

```bash
node scripts/test-factory-shadownet.js
```

The script:

1. If **no** `FA2_TOKEN_ADDRESS` in `.env`: originates the FA2 test contract (via RPC forging), using the compiled storage with the deployer address as admin.
2. **Mints** two tokens (token_id 0 and 1) to the deployer.
3. **create_and_deposit**: params with burn/reward and reward_deposit; amount = platform_fee.
4. **burn**: deployer “burns” 1 edition of token 0 (campaign_id 0).
5. **redeem**: deployer redeems (receives 1 edition of token 1).

If everything succeeds, the console shows: `E2E test passed: create_and_deposit → burn → redeem.`

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `TEZOS_RPC_URL` | No | Default: `https://rpc.shadownet.teztnets.com` |
| `DEPLOYER_PRIVATE_KEY` | Yes | Key with tez (edsk...). |
| `FACTORY_ADDRESS` or `NEXT_PUBLIC_FACTORY_ADDRESS` | Yes | Factory address (KT1...). |
| `FA2_TOKEN_ADDRESS` | No | If set, the script does not originate the FA2 and uses this contract (must have `mint`, `transfer`, `update_operators`). |

## Possible errors

- **FA2 token not compiled** — Run `deploy/deploy_fa2.py` in WSL (or set `FA2_TOKEN_ADDRESS`).
- **invalid_signature** / **gas_limit_too_high** — Taquito may have protocol 024 compatibility issues on Shadownet for contract calls (not for origination). See [Deploy on Shadownet](deploy-shadownet.md) section 10. In that case, try another network or wait for Taquito/Beacon update.
- **Missing FACTORY_ADDRESS** — Set the factory address returned by the deploy in `.env`.

## References

- [Deploy on Shadownet](deploy-shadownet.md) — how to deploy the factory and token.
- [Factory contract — Specification](../architecture/contracts/factory-spec.md).
- Script: `scripts/test-factory-shadownet.js`.

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
