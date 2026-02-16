# Smart Contracts — Burn-to-Redeem Factory

This directory contains the SmartPy implementation of the Burn-to-Redeem Factory contract and its test suite.

## Prerequisites

- **Python 3.10+** (with `pip`)
- **SmartPy** (`pip install smartpy-tezos`)
- **octez-client** (for deployment to testnet)

## Setup

```bash
# Create and activate a virtual environment (recommended)
python -m venv smartpy-env

# Linux/macOS:
source smartpy-env/bin/activate

# Windows (PowerShell):
.\smartpy-env\Scripts\Activate.ps1

# Install SmartPy
pip install smartpy-tezos
```

## File Structure

```
contracts/
├── README.md                  # This file
├── factory.py                 # Factory contract (main contract)
├── fa2_test_token.py          # Minimal FA2 token for testing
├── factory_tests.py           # Comprehensive test suite
└── deploy.py                  # Deployment compilation script
```

## Running Tests

```bash
# From the project root:
cd contracts
python factory_tests.py

# Or run individual test files:
python fa2_test_token.py    # FA2 test token standalone tests
python factory.py           # (no tests in this file, just the contract)
```

Test output will be written to subdirectories named after each test scenario (e.g., `test_create_campaign/`, `test_burn_flow/`, etc.).

## Test Coverage

The test suite (`factory_tests.py`) covers:

| # | Test | Description |
|---|------|-------------|
| 1 | Campaign creation | Full create + deposit flow |
| 2 | Platform fee | Fee required and verified |
| 3 | Validations | burn_amount=0, reward_amount=0, invalid time window |
| 4 | Burn flow | User burns token through factory |
| 5 | Redeem flow | User redeems reward after burning |
| 6 | End-to-end | Complete flow with multiple users |
| 7 | No credit | Redeem without prior burn fails |
| 8 | Exhausted rewards | Burn rejected when no reward available |
| 9 | total_max | Global redeem limit enforced |
| 10 | per_address_max | Per-user redeem limit enforced |
| 11 | Time window | Burn/redeem respect start/end times |
| 12 | Specific token IDs | Only accepted token IDs can be burned |
| 13 | Nonexistent campaign | Operations on invalid campaign_id fail |
| 14 | Deposit without pending | deposit_reward without create_campaign fails |
| 15 | Views | get_campaign, get_redeem_credits, get_next_campaign_id |
| 16 | Multiple campaigns | Factory supports concurrent campaigns |

## Compiling for Deployment

```bash
cd contracts

# Set output directory
SMARTPY_OUTPUT_DIR=./output python deploy.py

# The compiled Michelson will be in:
# contracts/output/factory_deploy/
```

## Deploying to Testnet (Ghostnet)

1. **Get test tez** from the faucet: https://faucet.ghostnet.teztnets.com/

2. **Import your key** into octez-client:
   ```bash
   octez-client --endpoint https://ghostnet.ecadinfra.com import secret key mykey unencrypted:<your_key>
   ```

3. **Originate the contract:**
   ```bash
   octez-client --endpoint https://ghostnet.ecadinfra.com \
     originate contract BurnToRedeemFactory \
     transferring 0 from mykey \
     running output/factory_deploy/step_001_cont_0_contract.tz \
     --init "$(cat output/factory_deploy/step_001_cont_0_storage.tz)" \
     --burn-cap 5
   ```

4. **Save the contract address** (KT1...) — you'll need it for `NEXT_PUBLIC_FACTORY_ADDRESS` in the app.

## Architecture Reference

See [docs/arquitetura/contrato-factory.md](../docs/arquitetura/contrato-factory.md) for the full specification.

## Key Design Decisions

- **Deposit model**: Creator deposits reward tokens into the factory to activate a campaign
- **Burn via factory**: Users send burn tokens to the factory (not directly to burn address); factory forwards to `tz1burnburnburnburnburnburnburjAYjjX`
- **Redeem credits**: On-chain tracking of who burned what; no off-chain indexer needed
- **Checks-effects-interactions**: Storage updated before external calls (reentrancy protection)
- **Reward protection**: Factory rejects burn tokens when no reward is available (§9.2)
