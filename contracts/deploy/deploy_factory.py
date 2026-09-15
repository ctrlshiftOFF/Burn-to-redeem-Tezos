"""
Burn-to-Redeem Factory — Deployment Script

Compiles the Factory contract and generates the Michelson output
needed for deployment to a Tezos testnet (Shadownet recommended).

Usage (from repo root or contracts/):
  cd contracts && SMARTPY_OUTPUT_DIR=./output python deploy/deploy_factory.py
  # or from contracts/: SMARTPY_OUTPUT_DIR=./output python -m deploy.deploy_factory

Output:
  contracts/output/factory_deploy/ — compiled Michelson code, storage, and metadata

After running, deploy with octez-client or use scripts/deploy-factory.js (Node).
"""

import os
import sys
import smartpy as sp

# Ensure we can import from src (contracts root is parent of deploy/)
_contracts_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _contracts_root not in sys.path:
    sys.path.insert(0, _contracts_root)

if "SMARTPY_OUTPUT_DIR" not in os.environ:
    os.environ["SMARTPY_OUTPUT_DIR"] = os.path.join(_contracts_root, "output")

from src.factory import factory_module
from deploy.config import (
    PLATFORM_WALLET,
    PLATFORM_FEE,
    COMMUNITY_WALLET,
    REDEEM_FEE_DEFAULT,
    REDEEM_SPLIT_COMMUNITY_PER_THOUSAND,
    REDEEM_SPLIT_CREATOR_PER_THOUSAND,
    REDEEM_SPLIT_PLATFORM_PER_THOUSAND,
    REDEEM_PLATFORM_SURCHARGE_PER_THOUSAND,
    REDEEM_MIN_FEE_COMMUNITY_PER_THOUSAND,
    INITIAL_GRACE_PERIOD_SECONDS,
    INITIAL_MAX_CREATE_BURN_ITEMS,
    INITIAL_MAX_BURN_BATCH_ITEMS,
    INITIAL_MAX_REDEEM_QUANTITY,
)


@sp.add_test()
def deploy_factory():
    """Compile the Factory contract for deployment."""
    scenario = sp.test_scenario("factory_deploy")

    factory = factory_module.BurnToRedeemFactory(
        platform_wallet=PLATFORM_WALLET,
        platform_fee=PLATFORM_FEE,
        community_wallet=COMMUNITY_WALLET,
        redeem_fee_default=REDEEM_FEE_DEFAULT,
        redeem_split_community_per_thousand=sp.nat(REDEEM_SPLIT_COMMUNITY_PER_THOUSAND),
        redeem_split_creator_per_thousand=sp.nat(REDEEM_SPLIT_CREATOR_PER_THOUSAND),
        redeem_split_platform_per_thousand=sp.nat(REDEEM_SPLIT_PLATFORM_PER_THOUSAND),
        redeem_platform_surcharge_per_thousand=sp.nat(REDEEM_PLATFORM_SURCHARGE_PER_THOUSAND),
        redeem_min_fee_community_per_thousand=sp.nat(
            REDEEM_MIN_FEE_COMMUNITY_PER_THOUSAND
        ),
        max_create_burn_items=sp.nat(INITIAL_MAX_CREATE_BURN_ITEMS),
        max_burn_batch_items=sp.nat(INITIAL_MAX_BURN_BATCH_ITEMS),
        max_redeem_quantity=sp.nat(INITIAL_MAX_REDEEM_QUANTITY),
        grace_period=INITIAL_GRACE_PERIOD_SECONDS,
    )
    scenario += factory

    scenario.h1("Factory Contract — Deployment Compilation")
    scenario.p("Platform wallet: " + str(PLATFORM_WALLET))
    scenario.p("Platform fee: " + str(PLATFORM_FEE))
    scenario.p("Community wallet: " + str(COMMUNITY_WALLET))
    scenario.p(
        "After compilation, use the generated .tz files "
        "with octez-client or Taquito to deploy."
    )


if __name__ == "__main__":
    print("=" * 60)
    print("Burn-to-Redeem Factory — Deployment Compilation")
    print("=" * 60)
    print()
    print("Run: cd contracts && SMARTPY_OUTPUT_DIR=./output python deploy/deploy_factory.py")
    print("Output: contracts/output/factory_deploy/")
    print()
    print("To deploy to Shadownet (recommended testnet):")
    print("  1. Get tez from faucet: https://faucet.shadownet.teztnets.com/")
    print("  2. Use: npm run deploy:factory  (from repo root)")
    print()
