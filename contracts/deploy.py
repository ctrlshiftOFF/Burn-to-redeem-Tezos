"""
Burn-to-Redeem Factory — Deployment Script

Compiles the Factory contract and generates the Michelson output
needed for deployment to a Tezos testnet (Shadownet recommended).

Usage:
  python contracts/deploy.py

Output:
  contracts/output/ — compiled Michelson code, storage, and metadata

After running, deploy with octez-client:
  octez-client originate contract BurnToRedeemFactory \
    transferring 0 from <your_account> \
    running contracts/output/factory_deploy/step_001_cont_0_contract.tz \
    --init "$(cat contracts/output/factory_deploy/step_001_cont_0_storage.tz)" \
    --burn-cap 5

Or use Taquito from the Next.js app for programmatic deployment.

Testnet references (Shadownet recommended):
  - Shadownet RPC: https://rpc.shadownet.teztnets.com
  - Shadownet Faucet: https://faucet.shadownet.teztnets.com/
  - Teztnets: https://teztnets.com/
"""

import smartpy as sp
import os
import sys

# Add contracts directory to path for imports
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from factory import factory_module


@sp.add_test()
def deploy_factory():
    """Compile the Factory contract for deployment."""
    scenario = sp.test_scenario("factory_deploy")

    # --- Configuration ---
    # Platform wallet: receives the creation fee
    # Replace with your actual wallet address before mainnet deploy
    PLATFORM_WALLET = sp.address("tz1burnburnburnburnburnburnburjAYjjX")

    # Platform fee: cost to create a campaign (0 for testnet/MVP)
    PLATFORM_FEE = sp.mutez(0)

    # Community wallet: receives unclaimed rewards after 3-day grace period
    # Replace with your actual wallet address (configurable via set_community_wallet)
    COMMUNITY_WALLET = sp.address("tz1KpgSb8Pe7AcD3NjWddibzmNS6RhS6w8AU")

    # --- Originate contract ---
    factory = factory_module.BurnToRedeemFactory(
        platform_wallet=PLATFORM_WALLET,
        platform_fee=PLATFORM_FEE,
        community_wallet=COMMUNITY_WALLET,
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
    print("Run this file with: python contracts/deploy.py")
    print("Output will be in: contracts/output/factory_deploy/")
    print()
    print("To deploy to Shadownet (recommended testnet):")
    print("  1. Get tez from faucet: https://faucet.shadownet.teztnets.com/")
    print("  2. Import key: octez-client --endpoint https://rpc.shadownet.teztnets.com import secret key <name> <key>")
    print("  3. Originate:")
    print("     octez-client --endpoint https://rpc.shadownet.teztnets.com \\")
    print("       originate contract BurnToRedeemFactory \\")
    print("       transferring 0 from <name> \\")
    print("       running output/factory_deploy/step_001_cont_0_contract.tz \\")
    print('       --init "$(cat output/factory_deploy/step_001_cont_0_storage.tz)" \\')
    print("       --burn-cap 5")
    print()
