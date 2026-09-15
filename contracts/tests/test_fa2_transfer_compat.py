"""
Tests for FA2 transfer parameter compatibility with the Factory CONTRACT helper.

Run from contracts/ (WSL recommended):
  SMARTPY_OUTPUT_DIR=./test_output python tests/test_fa2_transfer_compat.py

Notes:
- SmartPy scenarios accept multiple FA2-like layouts when logical shape matches;
  alternate record field order on another FA2 token may NOT trip INVALID_FA2 here.
  Use scripts/compare-fa2-transfer-entrypoints.js against RPC for Objkt contracts.

What we assert here:
- Canonical FA2TestToken (same transfer tx layout as factory_module) works for deposits.
- A contract without `%transfer` yields INVALID_FA2_CONTRACT on reward pull.
"""

import os
import sys

_contracts_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _contracts_root not in sys.path:
    sys.path.insert(0, _contracts_root)

if "SMARTPY_OUTPUT_DIR" not in os.environ:
    os.environ["SMARTPY_OUTPUT_DIR"] = os.path.join(_contracts_root, "test_output")

import smartpy as sp

from src.factory import factory_module
from src.fa2_test_token import fa2_test
from src.fa2_no_transfer_entrypoint import fa2_no_transfer_entrypoint


TEST_REDEEM_FEE_MIN = sp.mutez(0)
TEST_REDEEM_COMMUNITY = sp.nat(200)
TEST_REDEEM_CREATOR = sp.nat(750)
TEST_REDEEM_PLATFORM = sp.nat(50)
TEST_REDEEM_MIN_FEE_COMMUNITY = sp.nat(200)
TEST_REDEEM_PLATFORM_SURCHARGE = sp.nat(0)


def _factory(admin_addr, community_addr, platform_fee=sp.mutez(0)):
    return factory_module.BurnToRedeemFactory(
        platform_wallet=admin_addr,
        platform_fee=platform_fee,
        community_wallet=community_addr,
        redeem_fee_default=TEST_REDEEM_FEE_MIN,
        redeem_split_community_per_thousand=TEST_REDEEM_COMMUNITY,
        redeem_split_creator_per_thousand=TEST_REDEEM_CREATOR,
        redeem_split_platform_per_thousand=TEST_REDEEM_PLATFORM,
        redeem_min_fee_community_per_thousand=TEST_REDEEM_MIN_FEE_COMMUNITY,
        redeem_platform_surcharge_per_thousand=TEST_REDEEM_PLATFORM_SURCHARGE,
        max_create_burn_items=sp.nat(20),
        max_burn_batch_items=sp.nat(20),
        max_redeem_quantity=sp.nat(20),
        grace_period=259200,
    )


@sp.add_test()
def test_factory_accepts_canonical_fa2_reward_token():
    """Reward FA2 uses the same tx row layout as factory_module — create succeeds."""
    scenario = sp.test_scenario("test_factory_accepts_canonical_fa2_reward_token")
    admin = sp.test_account("admin")
    creator = sp.test_account("creator")
    community = sp.test_account("community")

    burn_token = fa2_test.FA2TestToken(admin.address)
    reward_token = fa2_test.FA2TestToken(admin.address)
    factory = _factory(admin.address, community.address)

    scenario += burn_token
    scenario += reward_token
    scenario += factory

    scenario.h1("Canonical FA2 reward token — create_and_deposit OK")

    reward_supply = sp.nat(10)
    reward_token.mint(to_=creator.address, amount=reward_supply, _sender=admin)
    reward_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=creator.address,
                    operator=factory.address,
                    token_id=sp.nat(0),
                )
            )
        ],
        _sender=creator,
    )
    factory.create_and_deposit(
        sp.record(
            name="Compat Campaign",
            slug_base="compat-campaign",
            burn_token_contract=burn_token.address,
            burn_items=[sp.pair(sp.nat(0), sp.nat(1))],
            credits_per_redeem=sp.nat(1),
            reward_token_contract=reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            reward_deposit=reward_supply,
            start_time=None,
            end_time=None,
            total_max=sp.nat(0),
            per_address_max=sp.nat(0),
            redeem_fee=sp.mutez(0),
        ),
        _sender=creator,
        _amount=sp.mutez(0),
    )


@sp.add_test()
def test_factory_rejects_reward_contract_without_fa2_transfer():
    """Reward address has no FA2 transfer — unwrap_some yields INVALID_FA2_CONTRACT."""
    scenario = sp.test_scenario(
        "test_factory_rejects_reward_contract_without_fa2_transfer"
    )
    admin = sp.test_account("admin")
    creator = sp.test_account("creator")
    community = sp.test_account("community")

    burn_token = fa2_test.FA2TestToken(admin.address)
    placeholder = fa2_no_transfer_entrypoint.RewardPlaceholder()
    factory = _factory(admin.address, community.address)

    scenario += burn_token
    scenario += placeholder
    scenario += factory

    scenario.h1("Reward contract without transfer — INVALID_FA2_CONTRACT")

    factory.create_and_deposit(
        sp.record(
            name="Compat Campaign",
            slug_base="compat-campaign",
            burn_token_contract=burn_token.address,
            burn_items=[sp.pair(sp.nat(0), sp.nat(1))],
            credits_per_redeem=sp.nat(1),
            reward_token_contract=placeholder.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            reward_deposit=sp.nat(10),
            start_time=None,
            end_time=None,
            total_max=sp.nat(0),
            per_address_max=sp.nat(0),
            redeem_fee=sp.mutez(0),
        ),
        _sender=creator,
        _amount=sp.mutez(0),
        _valid=False,
        _exception="INVALID_FA2_CONTRACT",
    )


def core_components_tests():
    """Expose scenarios for SmartPy batch runner if needed."""
    return [
        test_factory_accepts_canonical_fa2_reward_token,
        test_factory_rejects_reward_contract_without_fa2_transfer,
    ]
