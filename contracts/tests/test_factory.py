"""
Burn-to-Redeem Factory Contract — Test Suite

Comprehensive tests for the Factory contract covering:
1. Atomic campaign creation (create_and_deposit)
2. Burn flow (user burns token via factory)
3. Redeem flow (user redeems reward)
4. Full end-to-end flow
5. Edge cases and error conditions
6. Time window validation
7. Limits (total_max, per_address_max)
8. Security (unauthorized access, self-burn, etc.)
9. Withdraw (3 modes: to_creator, to_community, burn_remaining)
10. Claim expired (auto-transfer to community wallet after 3 days)
11. Set community wallet (admin only)
12. Auto-close when tokens run out

Run from contracts/: SMARTPY_OUTPUT_DIR=./test_output python tests/test_factory.py
Output in: contracts/test_output/ (each scenario in a subdirectory)
"""

import os
import sys
import smartpy as sp
from types import SimpleNamespace

# Contracts root = parent of tests/
_contracts_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _contracts_root not in sys.path:
    sys.path.insert(0, _contracts_root)

# Test output goes to contracts/test_output/
if "SMARTPY_OUTPUT_DIR" not in os.environ:
    os.environ["SMARTPY_OUTPUT_DIR"] = os.path.join(_contracts_root, "test_output")

# Import contract modules from src
from src.fa2_test_token import fa2_test
from src.factory import factory_module


# ================================================================
# Helper: set up a full test environment
# ================================================================

# Redeem fee config for tests: 0 so most tests don't need to pass tez on redeem
TEST_REDEEM_FEE_MIN = sp.mutez(0)
TEST_REDEEM_COMMUNITY = sp.nat(200)
TEST_REDEEM_CREATOR = sp.nat(750)
TEST_REDEEM_PLATFORM = sp.nat(50)
TEST_REDEEM_MIN_FEE_COMMUNITY = sp.nat(200)
TEST_REDEEM_PLATFORM_SURCHARGE = sp.nat(0)


def redeem_params(campaign_id, quantity=sp.nat(1)):
    """Argument for factory.redeem (campaign_id + batch quantity)."""
    return sp.record(campaign_id=campaign_id, quantity=quantity)


def setup_test_env(
    scenario,
    platform_fee=sp.mutez(0),
    redeem_fee_default=None,
    redeem_platform_surcharge_per_thousand=TEST_REDEEM_PLATFORM_SURCHARGE,
):
    """
    Creates a test environment with:
    - admin, creator, user1, user2, community accounts
    - burn_token: FA2 contract for tokens to burn
    - reward_token: FA2 contract for reward tokens
    - factory: BurnToRedeemFactory with community_wallet = community
    """
    admin = sp.test_account("admin")
    creator = sp.test_account("creator")
    user1 = sp.test_account("user1")
    user2 = sp.test_account("user2")
    community = sp.test_account("community")

    burn_token = fa2_test.FA2TestToken(admin.address)
    scenario += burn_token

    reward_token = fa2_test.FA2TestToken(admin.address)
    scenario += reward_token

    _redeem_fee_default = redeem_fee_default if redeem_fee_default is not None else TEST_REDEEM_FEE_MIN
    factory = factory_module.BurnToRedeemFactory(
        platform_wallet=admin.address,
        platform_fee=platform_fee,
        community_wallet=community.address,
        redeem_fee_default=_redeem_fee_default,
        redeem_split_community_per_thousand=TEST_REDEEM_COMMUNITY,
        redeem_split_creator_per_thousand=TEST_REDEEM_CREATOR,
        redeem_split_platform_per_thousand=TEST_REDEEM_PLATFORM,
        redeem_min_fee_community_per_thousand=TEST_REDEEM_MIN_FEE_COMMUNITY,
        redeem_platform_surcharge_per_thousand=redeem_platform_surcharge_per_thousand,
        max_create_burn_items=sp.nat(20),
        max_burn_batch_items=sp.nat(20),
        max_redeem_quantity=sp.nat(20),
        grace_period=259200,
    )
    scenario += factory

    return SimpleNamespace(
        admin=admin,
        creator=creator,
        user1=user1,
        user2=user2,
        community=community,
        burn_token=burn_token,
        reward_token=reward_token,
        factory=factory,
    )


def create_campaign_and_deposit(
    scenario, env, reward_supply=sp.nat(10), burn_items=None,
    credits_per_redeem=sp.nat(1), reward_amount=sp.nat(1), total_max=sp.nat(0),
    per_address_max=sp.nat(0), start_time=None, end_time=None,
    platform_fee=sp.mutez(0), reward_token_id=sp.nat(0), redeem_fee=sp.mutez(0),
    reward_mint_existing=False,
    name="Test Campaign", slug_base="test-campaign",
):
    """Helper: creates a campaign atomically (create_and_deposit).
    burn_items: list of (token_id, amount_per_credit), default [(0, 1)] for token 0.
    redeem_fee: creator fee per unit. 0 means redeem uses platform default fee instead.
    reward_mint_existing: if True, use mint_existing(reward_token_id) instead of mint()
      (FA2TestToken assigns a new id on each mint; use for 2nd+ campaigns with same reward token id).
    """
    if burn_items is None:
        burn_items = [sp.pair(sp.nat(0), sp.nat(1))]
    if reward_mint_existing:
        env.reward_token.mint_existing(
            to_=env.creator.address,
            token_id=reward_token_id,
            amount=reward_supply,
            _sender=env.admin,
        )
    else:
        env.reward_token.mint(
            to_=env.creator.address,
            amount=reward_supply,
            _sender=env.admin,
        )
    env.reward_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=env.creator.address,
                    operator=env.factory.address,
                    token_id=reward_token_id,
                )
            )
        ],
        _sender=env.creator,
    )
    env.factory.create_and_deposit(
        sp.record(
            name=name,
            slug_base=slug_base,
            burn_token_contract=env.burn_token.address,
            burn_items=burn_items,
            credits_per_redeem=credits_per_redeem,
            reward_token_contract=env.reward_token.address,
            reward_token_id=reward_token_id,
            reward_amount=reward_amount,
            reward_deposit=reward_supply,
            start_time=start_time,
            end_time=end_time,
            total_max=total_max,
            per_address_max=per_address_max,
            redeem_fee=redeem_fee,
        ),
        _sender=env.creator,
        _amount=platform_fee,
    )
    return reward_token_id


def mint_and_burn(scenario, env, user, campaign_id, token_id=None, amount=sp.nat(1)):
    """Helper: mints burn token(s) to user, approves factory, and burns via burn_batch."""
    if token_id is None:
        token_id = sp.nat(0)
    env.burn_token.mint(
        to_=user.address, amount=amount, _sender=env.admin
    )
    env.burn_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=user.address,
                    operator=env.factory.address,
                    token_id=token_id,
                )
            )
        ],
        _sender=user,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=campaign_id, burn_items=[sp.pair(token_id, amount)]),
        _sender=user,
    )


# ================================================================
# Test 1: Campaign Creation
# ================================================================

@sp.add_test()
def test_create_and_deposit():
    """Test: Atomic campaign creation (create_and_deposit)."""
    scenario = sp.test_scenario("test_create_and_deposit")
    env = setup_test_env(scenario)

    scenario.h1("Atomic campaign creation")

    env.reward_token.mint(
        to_=env.creator.address, amount=sp.nat(10), _sender=env.admin
    )
    env.reward_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=env.creator.address,
                    operator=env.factory.address,
                    token_id=sp.nat(0),
                )
            )
        ],
        _sender=env.creator,
    )
    env.factory.create_and_deposit(
        sp.record(
            name="Test Campaign",
            slug_base="test-campaign",
            burn_token_contract=env.burn_token.address,
            burn_items=[sp.pair(sp.nat(0), sp.nat(1))],
            credits_per_redeem=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            reward_deposit=sp.nat(10),
            start_time=None,
            end_time=None,
            total_max=sp.nat(0),
            per_address_max=sp.nat(0),
            redeem_fee=sp.mutez(0),
        ),
        _sender=env.creator,
    )

    scenario.verify(env.factory.data.next_campaign_id == sp.nat(1))
    scenario.verify(env.factory.data.campaigns.contains(sp.nat(0)))
    campaign0 = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign0.name == "Test Campaign")
    scenario.verify(campaign0.slug_base == "test-campaign")
    scenario.verify(campaign0.slug == "test-campaign-id0")
    scenario.verify(env.factory.data.slug_index["test-campaign-id0"] == sp.nat(0))
    scenario.verify(
        env.reward_token.data.ledger[(env.factory.address, sp.nat(0))]
        == sp.nat(10)
    )
    scenario.verify(
        env.reward_token.data.ledger[(env.creator.address, sp.nat(0))]
        == sp.nat(0)
    )


# ================================================================
# Test 2: Campaign Creation with Platform Fee
# ================================================================

@sp.add_test()
def test_create_and_deposit_with_fee():
    """Test: Campaign creation requires platform fee."""
    scenario = sp.test_scenario("test_create_and_deposit_with_fee")
    env = setup_test_env(scenario, platform_fee=sp.tez(5))

    scenario.h1("Campaign creation with platform fee")

    env.reward_token.mint(
        to_=env.creator.address, amount=sp.nat(10), _sender=env.admin
    )
    env.reward_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.creator.address, operator=env.factory.address, token_id=sp.nat(0),
        ))],
        _sender=env.creator,
    )

    campaign_params = sp.record(
        name="Test Campaign",
        slug_base="test-campaign",
        burn_token_contract=env.burn_token.address,
        burn_items=[sp.pair(sp.nat(0), sp.nat(1))],
        credits_per_redeem=sp.nat(1),
        reward_token_contract=env.reward_token.address,
        reward_token_id=sp.nat(0),
        reward_amount=sp.nat(1),
        reward_deposit=sp.nat(10),
        start_time=None,
        end_time=None,
        total_max=sp.nat(0),
        per_address_max=sp.nat(0),
        redeem_fee=sp.mutez(0),
    )

    # Without fee — fails
    env.factory.create_and_deposit(
        campaign_params,
        _sender=env.creator,
        _amount=sp.mutez(0),
        _valid=False,
        _exception="WRONG_FEE_AMOUNT",
    )

    # With excess fee — also fails (must be exact)
    env.factory.create_and_deposit(
        campaign_params,
        _sender=env.creator,
        _amount=sp.tez(6),
        _valid=False,
        _exception="WRONG_FEE_AMOUNT",
    )

    # With exact fee — succeeds
    env.factory.create_and_deposit(
        campaign_params,
        _sender=env.creator,
        _amount=sp.tez(5),
    )

    scenario.verify(env.factory.data.campaigns.contains(sp.nat(0)))


# ================================================================
# Test 3: Campaign Creation Validations
# ================================================================

@sp.add_test()
def test_create_and_deposit_validations():
    """Test: Campaign creation validation checks."""
    scenario = sp.test_scenario("test_create_and_deposit_validations")
    env = setup_test_env(scenario)

    scenario.h1("Campaign creation validations")

    # burn_items with zero amount
    env.factory.create_and_deposit(
        sp.record(
            name="Test Campaign",
            slug_base="test-campaign",
            burn_token_contract=env.burn_token.address,
            burn_items=[sp.pair(sp.nat(0), sp.nat(0))],
            credits_per_redeem=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            reward_deposit=sp.nat(1),
            start_time=None, end_time=None,
            total_max=sp.nat(0), per_address_max=sp.nat(0),
            redeem_fee=sp.mutez(0),
        ),
        _sender=env.creator,
        _valid=False,
        _exception="BURN_AMOUNT_ZERO",
    )

    # reward_amount = 0
    env.factory.create_and_deposit(
        sp.record(
            name="Test Campaign",
            slug_base="test-campaign",
            burn_token_contract=env.burn_token.address,
            burn_items=[sp.pair(sp.nat(0), sp.nat(1))],
            credits_per_redeem=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(0),
            reward_deposit=sp.nat(1),
            start_time=None, end_time=None,
            total_max=sp.nat(0), per_address_max=sp.nat(0),
            redeem_fee=sp.mutez(0),
        ),
        _sender=env.creator,
        _valid=False,
        _exception="REWARD_AMOUNT_ZERO",
    )

    # Invalid time window (start > end)
    env.factory.create_and_deposit(
        sp.record(
            name="Test Campaign",
            slug_base="test-campaign",
            burn_token_contract=env.burn_token.address,
            burn_items=[sp.pair(sp.nat(0), sp.nat(1))],
            credits_per_redeem=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            reward_deposit=sp.nat(1),
            start_time=sp.Some(sp.timestamp(200)),
            end_time=sp.Some(sp.timestamp(100)),
            total_max=sp.nat(0), per_address_max=sp.nat(0),
            redeem_fee=sp.mutez(0),
        ),
        _sender=env.creator,
        _valid=False,
        _exception="INVALID_TIME_WINDOW",
    )

    # reward_deposit < reward_amount
    env.factory.create_and_deposit(
        sp.record(
            name="Test Campaign",
            slug_base="test-campaign",
            burn_token_contract=env.burn_token.address,
            burn_items=[sp.pair(sp.nat(0), sp.nat(1))],
            credits_per_redeem=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(10),
            reward_deposit=sp.nat(5),
            start_time=None, end_time=None,
            total_max=sp.nat(0), per_address_max=sp.nat(0),
            redeem_fee=sp.mutez(0),
        ),
        _sender=env.creator,
        _valid=False,
        _exception="INSUFFICIENT_REWARD_DEPOSIT",
    )

    # burn_items with more than 20 elements
    env.factory.create_and_deposit(
        sp.record(
            name="Test Campaign",
            slug_base="test-campaign",
            burn_token_contract=env.burn_token.address,
            burn_items=[
                sp.pair(sp.nat(i), sp.nat(1)) for i in range(21)
            ],
            credits_per_redeem=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            reward_deposit=sp.nat(1),
            start_time=None, end_time=None,
            total_max=sp.nat(0), per_address_max=sp.nat(0),
            redeem_fee=sp.mutez(0),
        ),
        _sender=env.creator,
        _valid=False,
        _exception="CREATE_BURN_ITEMS_TOO_MANY",
    )

    # duplicate token_id in burn_items
    env.factory.create_and_deposit(
        sp.record(
            name="Test Campaign",
            slug_base="test-campaign",
            burn_token_contract=env.burn_token.address,
            burn_items=[
                sp.pair(sp.nat(0), sp.nat(1)),
                sp.pair(sp.nat(1), sp.nat(1)),
                sp.pair(sp.nat(0), sp.nat(5)),
            ],
            credits_per_redeem=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            reward_deposit=sp.nat(1),
            start_time=None, end_time=None,
            total_max=sp.nat(0), per_address_max=sp.nat(0),
            redeem_fee=sp.mutez(0),
        ),
        _sender=env.creator,
        _valid=False,
        _exception="DUPLICATE_TOKEN_ID",
    )


# ================================================================
# Test 3b: create_and_deposit accepts up to 20 burn_items
# ================================================================

@sp.add_test()
def test_burn_token_ids_max_twenty_accepted():
    """Test: Campaign with exactly 20 burn_items is accepted."""
    scenario = sp.test_scenario("test_burn_token_ids_max_twenty_accepted")
    env = setup_test_env(scenario)

    scenario.h1("Up to 20 burn_items allowed")

    env.reward_token.mint(
        to_=env.creator.address, amount=sp.nat(10), _sender=env.admin
    )
    env.reward_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.creator.address,
            operator=env.factory.address,
            token_id=sp.nat(0),
        ))],
        _sender=env.creator,
    )
    env.factory.create_and_deposit(
        sp.record(
            name="Test Campaign",
            slug_base="test-campaign",
            burn_token_contract=env.burn_token.address,
            burn_items=[sp.pair(sp.nat(i), sp.nat(1)) for i in range(20)],
            credits_per_redeem=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            reward_deposit=sp.nat(10),
            start_time=None,
            end_time=None,
            total_max=sp.nat(0),
            per_address_max=sp.nat(0),
            redeem_fee=sp.mutez(0),
        ),
        _sender=env.creator,
    )
    scenario.verify(env.factory.data.campaigns.contains(sp.nat(0)))
    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(sp.len(campaign.burn_amount_by_token_id) == 20)


# ================================================================
# Test 4: Full Burn Flow
# ================================================================

@sp.add_test()
def test_burn_flow():
    """Test: User burns a token through the factory."""
    scenario = sp.test_scenario("test_burn_flow")
    env = setup_test_env(scenario)

    scenario.h1("Burn flow")

    create_campaign_and_deposit(scenario, env)

    env.burn_token.mint(
        to_=env.user1.address, amount=sp.nat(1), _sender=env.admin
    )
    burn_token_id = sp.nat(0)
    env.burn_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=env.user1.address,
                    operator=env.factory.address,
                    token_id=burn_token_id,
                )
            )
        ],
        _sender=env.user1,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(burn_token_id, sp.nat(1))]),
        _sender=env.user1,
    )

    scenario.verify(
        env.factory.get_redeem_credits(
            sp.record(campaign_id=sp.nat(0), address=env.user1.address)
        )
        == sp.nat(1)
    )

    burn_address = sp.address("tz1burnburnburnburnburnburnburjAYjjX")
    scenario.verify(
        env.burn_token.data.ledger[(burn_address, burn_token_id)]
        == sp.nat(1)
    )
    scenario.verify(
        env.burn_token.data.ledger[(env.user1.address, burn_token_id)]
        == sp.nat(0)
    )


# ================================================================
# Test 5: Full Redeem Flow
# ================================================================

@sp.add_test()
def test_redeem_flow():
    """Test: User redeems reward after burning."""
    scenario = sp.test_scenario("test_redeem_flow")
    env = setup_test_env(scenario)

    scenario.h1("Redeem flow")

    reward_token_id = create_campaign_and_deposit(scenario, env)
    mint_and_burn(scenario, env, env.user1, sp.nat(0))

    env.factory.redeem(redeem_params(sp.nat(0)), _sender=env.user1)

    scenario.verify(
        env.reward_token.data.ledger[(env.user1.address, reward_token_id)]
        == sp.nat(1)
    )
    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.reward_balance == sp.nat(9))
    scenario.verify(campaign.redeem_quantity_total == sp.nat(1))
    scenario.verify(
        env.factory.get_redeem_credits(
            sp.record(campaign_id=sp.nat(0), address=env.user1.address)
        )
        == sp.nat(0)
    )


# ================================================================
# Test 6: Full End-to-End Flow
# ================================================================

@sp.add_test()
def test_end_to_end():
    """Test: Complete flow — create campaign, burn, redeem."""
    scenario = sp.test_scenario("test_end_to_end")
    env = setup_test_env(scenario)

    scenario.h1("End-to-end flow")

    reward_token_id = create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(5),
        burn_items=[sp.pair(sp.nat(0), sp.nat(1)), sp.pair(sp.nat(1), sp.nat(1))],
    )

    # User1 burns and redeems
    env.burn_token.mint(
        to_=env.user1.address, amount=sp.nat(1), _sender=env.admin
    )
    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user1.address, operator=env.factory.address, token_id=sp.nat(0),
        ))],
        _sender=env.user1,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(1))]),
        _sender=env.user1,
    )
    env.factory.redeem(redeem_params(sp.nat(0)), _sender=env.user1)

    # User2 burns and redeems
    env.burn_token.mint(
        to_=env.user2.address, amount=sp.nat(1), _sender=env.admin
    )
    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user2.address, operator=env.factory.address, token_id=sp.nat(1),
        ))],
        _sender=env.user2,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(1), sp.nat(1))]),
        _sender=env.user2,
    )
    env.factory.redeem(redeem_params(sp.nat(0)), _sender=env.user2)

    scenario.verify(
        env.reward_token.data.ledger[(env.user1.address, reward_token_id)]
        == sp.nat(1)
    )
    scenario.verify(
        env.reward_token.data.ledger[(env.user2.address, reward_token_id)]
        == sp.nat(1)
    )
    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.reward_balance == sp.nat(3))
    scenario.verify(campaign.redeem_quantity_total == sp.nat(2))


# ================================================================
# Test 7: Redeem Without Credit Fails
# ================================================================

@sp.add_test()
def test_redeem_without_credit_fails():
    """Test: Redeem fails if user has no credit."""
    scenario = sp.test_scenario("test_redeem_without_credit")
    env = setup_test_env(scenario)

    scenario.h1("Redeem without credit fails")
    create_campaign_and_deposit(scenario, env)

    env.factory.redeem(
        redeem_params(sp.nat(0)), _sender=env.user1,
        _valid=False, _exception="NO_REDEEM_CREDIT",
    )


# ================================================================
# Test 7b: Redeem with fee split (creator defined fee > 0)
# ================================================================

@sp.add_test()
def test_redeem_with_fee_split():
    """Test: Creator defined fee > 0; redeem succeeds and user gets reward."""
    scenario = sp.test_scenario("test_redeem_with_fee_split")
    env = setup_test_env(scenario)

    scenario.h1("Redeem with fee split (creator gets share)")
    create_campaign_and_deposit(
        scenario, env, redeem_fee=sp.tez(1),
    )
    mint_and_burn(scenario, env, env.user1, sp.nat(0))

    env.factory.redeem(redeem_params(sp.nat(0)), _sender=env.user1, _amount=sp.tez(1))

    scenario.verify(
        env.reward_token.data.ledger[(env.user1.address, sp.nat(0))] == sp.nat(1)
    )
    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.uses_custom_redeem_fee == True)


# ================================================================
# Test 7c: Redeem creator no split (creator chose 0)
# ================================================================

@sp.add_test()
def test_redeem_creator_no_split():
    """Test: Creator chose 0; campaign stores 0 and redeem charges fee_default."""
    scenario = sp.test_scenario("test_redeem_creator_no_split")
    env = setup_test_env(scenario, redeem_fee_default=sp.tez(1))

    scenario.h1("Redeem when creator chose 0 (default fee path)")
    create_campaign_and_deposit(scenario, env, redeem_fee=sp.mutez(0))
    mint_and_burn(scenario, env, env.user1, sp.nat(0))

    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.redeem_fee == sp.mutez(0))
    scenario.verify(campaign.uses_custom_redeem_fee == False)

    env.factory.redeem(redeem_params(sp.nat(0)), _sender=env.user1, _amount=sp.tez(1))

    scenario.verify(
        env.reward_token.data.ledger[(env.user1.address, sp.nat(0))] == sp.nat(1)
    )


# ================================================================
# Test 7c-ter: create fee floor for custom redeem_fee
# ================================================================

@sp.add_test()
def test_create_redeem_fee_must_be_zero_or_at_least_default():
    """Test: redeem_fee on create must be 0 or >= redeem_fee_default."""
    scenario = sp.test_scenario("test_create_redeem_fee_must_be_zero_or_at_least_default")
    env = setup_test_env(scenario, redeem_fee_default=sp.tez(5))

    scenario.h1("Create enforces custom redeem fee floor tied to default fee")

    # 0 is allowed (default-fee path at redeem)
    create_campaign_and_deposit(
        scenario, env, slug_base="fee-zero", redeem_fee=sp.mutez(0),
    )

    # Exactly default is allowed
    create_campaign_and_deposit(
        scenario, env, slug_base="fee-at-floor", redeem_fee=sp.tez(5), reward_mint_existing=True,
    )

    # Dust value below default is rejected
    env.reward_token.mint_existing(
        to_=env.creator.address,
        token_id=sp.nat(0),
        amount=sp.nat(10),
        _sender=env.admin,
    )
    env.reward_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=env.creator.address,
                    operator=env.factory.address,
                    token_id=sp.nat(0),
                )
            )
        ],
        _sender=env.creator,
    )
    env.factory.create_and_deposit(
        sp.record(
            name="Test Campaign",
            slug_base="fee-below-floor",
            burn_token_contract=env.burn_token.address,
            burn_items=[sp.pair(sp.nat(0), sp.nat(1))],
            credits_per_redeem=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            reward_deposit=sp.nat(10),
            start_time=None,
            end_time=None,
            total_max=sp.nat(0),
            per_address_max=sp.nat(0),
            redeem_fee=sp.mutez(1_000),  # 0.001 tez
        ),
        _sender=env.creator,
        _valid=False,
        _exception="REDEEM_FEE_BELOW_DEFAULT",
    )


# ================================================================
# Test 7c-bis: Redeem with quantity > 1 (fee scales by quantity for creator fee)
# ================================================================

@sp.add_test()
def test_redeem_quantity_three_single_call():
    """Test: quantity=3 debits 3 credits, transfers 3 reward units, and charges 3x creator fee."""
    scenario = sp.test_scenario("test_redeem_quantity_three_single_call")
    env = setup_test_env(scenario)

    scenario.h1("Redeem batch quantity=3 with creator fee multiplied by quantity")
    create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(20), redeem_fee=sp.tez(1),
    )

    env.burn_token.mint(to_=env.user1.address, amount=sp.nat(3), _sender=env.admin)
    env.burn_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=env.user1.address,
                    operator=env.factory.address,
                    token_id=sp.nat(0),
                )
            )
        ],
        _sender=env.user1,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(3))]),
        _sender=env.user1,
    )

    env.factory.redeem(
        redeem_params(sp.nat(0), sp.nat(3)),
        _sender=env.user1,
        _amount=sp.tez(3),
    )

    scenario.verify(
        env.reward_token.data.ledger[(env.user1.address, sp.nat(0))] == sp.nat(3)
    )
    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.redeem_quantity_total == sp.nat(3))
    scenario.verify(
        env.factory.get_redeem_credits(
            sp.record(campaign_id=sp.nat(0), address=env.user1.address)
        )
        == sp.nat(0)
    )
    scenario.verify(env.factory.balance == sp.mutez(0))


@sp.add_test()
def test_redeem_creator_fee_with_platform_surcharge():
    """Test: For creator fee > 0, redeem amount = quantity * creator_fee + surcharge(creator_fee)."""
    scenario = sp.test_scenario("test_redeem_creator_fee_with_platform_surcharge")
    env = setup_test_env(
        scenario,
        redeem_fee_default=sp.tez(5),
        redeem_platform_surcharge_per_thousand=sp.nat(200),
    )

    scenario.h1("Creator fee path: quantity multiplier + platform surcharge")
    create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(20), redeem_fee=sp.tez(5),
    )

    env.burn_token.mint(to_=env.user1.address, amount=sp.nat(3), _sender=env.admin)
    env.burn_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=env.user1.address,
                    operator=env.factory.address,
                    token_id=sp.nat(0),
                )
            )
        ],
        _sender=env.user1,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(3))]),
        _sender=env.user1,
    )

    # Expected = 3 * 5 tez + 20% of 5 tez = 16 tez
    env.factory.redeem(
        redeem_params(sp.nat(0), sp.nat(3)),
        _sender=env.user1,
        _amount=sp.tez(16),
    )
    scenario.verify(env.factory.balance == sp.mutez(0))


@sp.add_test()
def test_redeem_creator_fee_surcharge_wrong_amount_rejected():
    """Test: Missing creator-fee multiplier or surcharge is rejected by exact amount check."""
    scenario = sp.test_scenario("test_redeem_creator_fee_surcharge_wrong_amount_rejected")
    env = setup_test_env(
        scenario,
        redeem_fee_default=sp.tez(5),
        redeem_platform_surcharge_per_thousand=sp.nat(200),
    )

    scenario.h1("Creator fee path: exact amount enforcement with surcharge")
    create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(20), redeem_fee=sp.tez(5),
    )
    mint_and_burn(scenario, env, env.user1, sp.nat(0), amount=sp.nat(3))

    # Wrong: only 1x creator fee (no quantity scaling, no surcharge)
    env.factory.redeem(
        redeem_params(sp.nat(0), sp.nat(3)),
        _sender=env.user1,
        _amount=sp.tez(5),
        _valid=False,
        _exception="INCORRECT_REDEEM_FEE",
    )

    # Wrong: quantity scaling but no surcharge (15 tez)
    env.factory.redeem(
        redeem_params(sp.nat(0), sp.nat(3)),
        _sender=env.user1,
        _amount=sp.tez(15),
        _valid=False,
        _exception="INCORRECT_REDEEM_FEE",
    )


@sp.add_test()
def test_redeem_creator_fee_surcharge_capped_by_default_fee():
    """Test: For creator fee > 0, surcharge is capped by redeem_fee_default."""
    scenario = sp.test_scenario("test_redeem_creator_fee_surcharge_capped_by_default_fee")
    env = setup_test_env(
        scenario,
        redeem_fee_default=sp.tez(5),
        redeem_platform_surcharge_per_thousand=sp.nat(250),
    )

    scenario.h1("Creator fee surcharge uses min(percent fee, default fee)")
    create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(10), redeem_fee=sp.tez(50),
    )
    mint_and_burn(scenario, env, env.user1, sp.nat(0), amount=sp.nat(1))

    # Uncapped value would be 50 + 12.5 = 62.5 tez, but surcharge cap is 5 tez.
    env.factory.redeem(
        redeem_params(sp.nat(0), sp.nat(1)),
        _sender=env.user1,
        _amount=sp.mutez(62_500_000),
        _valid=False,
        _exception="INCORRECT_REDEEM_FEE",
    )

    # Capped expected fee = 50 + 5 = 55 tez.
    env.factory.redeem(
        redeem_params(sp.nat(0), sp.nat(1)),
        _sender=env.user1,
        _amount=sp.tez(55),
    )
    scenario.verify(env.factory.balance == sp.mutez(0))


@sp.add_test()
def test_redeem_quantity_validation_failures():
    """Test: quantity 0, too large, insufficient credits, total_max, per_address, stock."""
    scenario = sp.test_scenario("test_redeem_quantity_validation_failures")
    env = setup_test_env(scenario)

    scenario.h1("Redeem quantity validation failures")

    # --- Invalid quantity & insufficient credits (1 credit) ---
    create_campaign_and_deposit(scenario, env, reward_supply=sp.nat(100))
    env.burn_token.mint(to_=env.user1.address, amount=sp.nat(1), _sender=env.admin)
    env.burn_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=env.user1.address,
                    operator=env.factory.address,
                    token_id=sp.nat(0),
                )
            )
        ],
        _sender=env.user1,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(1))]),
        _sender=env.user1,
    )

    env.factory.redeem(
        redeem_params(sp.nat(0), sp.nat(0)),
        _sender=env.user1,
        _valid=False,
        _exception="INVALID_REDEEM_QUANTITY",
    )
    env.factory.redeem(
        redeem_params(sp.nat(0), sp.nat(21)),
        _sender=env.user1,
        _valid=False,
        _exception="REDEEM_QUANTITY_TOO_LARGE",
    )
    env.factory.redeem(
        redeem_params(sp.nat(0), sp.nat(2)),
        _sender=env.user1,
        _valid=False,
        _exception="NO_REDEEM_CREDIT",
    )

    # --- total_max=5: burn within budget, redeem 4 then 2 exceeds cap ---
    create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(30), total_max=sp.nat(5),
        reward_mint_existing=True,
    )
    env.burn_token.mint_existing(
        to_=env.user2.address,
        token_id=sp.nat(0),
        amount=sp.nat(5),
        _sender=env.admin,
    )
    env.burn_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=env.user2.address,
                    operator=env.factory.address,
                    token_id=sp.nat(0),
                )
            )
        ],
        _sender=env.user2,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(1), burn_items=[sp.pair(sp.nat(0), sp.nat(5))]),
        _sender=env.user2,
    )
    env.factory.redeem(redeem_params(sp.nat(1), sp.nat(4)), _sender=env.user2)
    env.factory.redeem(
        redeem_params(sp.nat(1), sp.nat(2)),
        _sender=env.user2,
        _valid=False,
        _exception="TOTAL_MAX_REACHED",
    )

    # --- per_address_max=2 ---
    create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(20), per_address_max=sp.nat(2),
        reward_mint_existing=True,
    )
    env.burn_token.mint_existing(
        to_=env.user1.address,
        token_id=sp.nat(0),
        amount=sp.nat(2),
        _sender=env.admin,
    )
    env.burn_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=env.user1.address,
                    operator=env.factory.address,
                    token_id=sp.nat(0),
                )
            )
        ],
        _sender=env.user1,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(2), burn_items=[sp.pair(sp.nat(0), sp.nat(2))]),
        _sender=env.user1,
    )
    env.factory.redeem(redeem_params(sp.nat(2), sp.nat(2)), _sender=env.user1)
    env.factory.redeem(
        redeem_params(sp.nat(2), sp.nat(1)),
        _sender=env.user1,
        _valid=False,
        _exception="PER_ADDRESS_MAX_REACHED",
    )

    # --- AR-2: burn cannot mint credits beyond reward_balance backing ---
    create_campaign_and_deposit(
        scenario,
        env,
        reward_supply=sp.nat(4),
        credits_per_redeem=sp.nat(1),
        reward_amount=sp.nat(2),
        reward_mint_existing=True,
    )
    env.burn_token.mint_existing(
        to_=env.user2.address,
        token_id=sp.nat(0),
        amount=sp.nat(4),
        _sender=env.admin,
    )
    env.burn_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=env.user2.address,
                    operator=env.factory.address,
                    token_id=sp.nat(0),
                )
            )
        ],
        _sender=env.user2,
    )
    # 4 credits would need 4×2=8 reward tokens; pool has 4 → blocked at burn
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(3), burn_items=[sp.pair(sp.nat(0), sp.nat(4))]),
        _sender=env.user2,
        _valid=False,
        _exception="NO_REWARD_AVAILABLE",
    )
    # Backed burn (2 credits → 2×2=4 <= 4) then redeem OK
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(3), burn_items=[sp.pair(sp.nat(0), sp.nat(2))]),
        _sender=env.user2,
    )
    env.factory.redeem(redeem_params(sp.nat(3), sp.nat(1)), _sender=env.user2)
    env.factory.redeem(redeem_params(sp.nat(3), sp.nat(1)), _sender=env.user2)


# ================================================================
# Test 7d: Admin set_redeem_fee_split
# ================================================================

@sp.add_test()
def test_set_redeem_fee_split():
    """Test: Admin alters redeem fee split."""
    scenario = sp.test_scenario("test_set_redeem_fee_split")
    env = setup_test_env(scenario)

    scenario.h1("Admin set_redeem_fee_split")
    split_before = env.factory.get_redeem_fee_split()
    scenario.verify(split_before.community == 200)
    scenario.verify(split_before.creator == 750)
    scenario.verify(split_before.platform == 50)

    env.factory.set_redeem_fee_split(
        sp.record(
            community_per_thousand=sp.nat(100),
            creator_per_thousand=sp.nat(800),
            platform_per_thousand=sp.nat(100),
        ),
        _sender=env.admin,
    )
    split_after = env.factory.get_redeem_fee_split()
    scenario.verify(split_after.community == 100)
    scenario.verify(split_after.creator == 800)
    scenario.verify(split_after.platform == 100)


# ================================================================
# Test 7e: Admin set_redeem_fee_default
# ================================================================

@sp.add_test()
def test_set_redeem_fee_default():
    """Test: Admin alters minimum redeem fee when creator chooses 0."""
    scenario = sp.test_scenario("test_set_redeem_fee_default")
    env = setup_test_env(scenario)

    scenario.h1("Admin set_redeem_fee_default")
    scenario.verify(env.factory.get_redeem_fee_default() == sp.mutez(0))

    env.factory.set_redeem_fee_default(sp.tez(2), _sender=env.admin)
    scenario.verify(env.factory.get_redeem_fee_default() == sp.tez(2))


# ================================================================
# Test 7f: platform_wallet set_redeem_min_fee_split
# ================================================================

@sp.add_test()
def test_set_redeem_min_fee_split():
    """Test: platform_wallet alters the minimum-fee community split (creator chose 0)."""
    scenario = sp.test_scenario("test_set_redeem_min_fee_split")
    env = setup_test_env(scenario)

    scenario.h1("platform_wallet set_redeem_min_fee_split")
    scenario.verify(env.factory.get_redeem_min_fee_split() == 200)

    env.factory.set_redeem_min_fee_split(sp.nat(300), _sender=env.admin)
    scenario.verify(env.factory.get_redeem_min_fee_split() == 300)


# ================================================================
# Test 7g: platform_wallet set_redeem_platform_surcharge
# ================================================================

@sp.add_test()
def test_set_redeem_platform_surcharge():
    """Test: platform_wallet alters surcharge applied to creator-defined redeem fee."""
    scenario = sp.test_scenario("test_set_redeem_platform_surcharge")
    env = setup_test_env(scenario)

    scenario.h1("platform_wallet set_redeem_platform_surcharge")
    scenario.verify(env.factory.get_redeem_platform_surcharge() == 0)

    env.factory.set_redeem_platform_surcharge(sp.nat(250), _sender=env.admin)
    scenario.verify(env.factory.get_redeem_platform_surcharge() == 250)

    env.factory.set_redeem_platform_surcharge(
        sp.nat(251),
        _sender=env.admin,
        _valid=False,
        _exception="INVALID_PERCENT",
    )
    scenario.verify(env.factory.get_redeem_platform_surcharge() == 250)


# ================================================================
# Test 8: Redeem Exhausted Rewards
# ================================================================

@sp.add_test()
def test_redeem_exhausted_rewards():
    """Test: Redeem fails when reward balance is 0."""
    scenario = sp.test_scenario("test_redeem_exhausted")
    env = setup_test_env(scenario)

    scenario.h1("Redeem with exhausted rewards")

    create_campaign_and_deposit(scenario, env, reward_supply=sp.nat(1))
    mint_and_burn(scenario, env, env.user1, sp.nat(0))
    env.factory.redeem(redeem_params(sp.nat(0)), _sender=env.user1)

    # User2 tries to burn — no reward available
    env.burn_token.mint(
        to_=env.user2.address, amount=sp.nat(1), _sender=env.admin
    )
    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user2.address, operator=env.factory.address, token_id=sp.nat(1),
        ))],
        _sender=env.user2,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(1), sp.nat(1))]),
        _sender=env.user2,
        _valid=False,
        _exception="CAMPAIGN_CLOSED",
    )


# ================================================================
# Test 9: Total Max Limit
# ================================================================

@sp.add_test()
def test_total_max_limit():
    """Test: total_max limits number of redeems."""
    scenario = sp.test_scenario("test_total_max_limit")
    env = setup_test_env(scenario)

    scenario.h1("Total max limit")

    create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(10), total_max=sp.nat(1),
        burn_items=[sp.pair(sp.nat(0), sp.nat(1)), sp.pair(sp.nat(1), sp.nat(1))],
    )

    # User1 burns and redeems (uses the one slot)
    env.burn_token.mint(to_=env.user1.address, amount=sp.nat(1), _sender=env.admin)
    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user1.address, operator=env.factory.address, token_id=sp.nat(0),
        ))],
        _sender=env.user1,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(1))]),
        _sender=env.user1,
    )
    env.factory.redeem(redeem_params(sp.nat(0)), _sender=env.user1)

    # User2 cannot burn again: total_max applies before redeem (burn_batch rejects)
    env.burn_token.mint(to_=env.user2.address, amount=sp.nat(1), _sender=env.admin)
    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user2.address, operator=env.factory.address, token_id=sp.nat(1),
        ))],
        _sender=env.user2,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(1), sp.nat(1))]),
        _sender=env.user2,
        _valid=False,
        _exception="TOTAL_MAX_REACHED",
    )


# ================================================================
# Test 10: Per Address Max Limit
# ================================================================

@sp.add_test()
def test_per_address_max_limit():
    """Test: per_address_max limits redeems; further burns are blocked (AR-1)."""
    scenario = sp.test_scenario("test_per_address_max_limit")
    env = setup_test_env(scenario)

    scenario.h1("Per address max limit")

    create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(10), per_address_max=sp.nat(1),
        burn_items=[sp.pair(sp.nat(0), sp.nat(1)), sp.pair(sp.nat(1), sp.nat(1))],
    )

    env.burn_token.mint(to_=env.user1.address, amount=sp.nat(1), _sender=env.admin)
    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user1.address, operator=env.factory.address, token_id=sp.nat(0),
        ))],
        _sender=env.user1,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(1))]),
        _sender=env.user1,
    )
    env.factory.redeem(redeem_params(sp.nat(0)), _sender=env.user1)

    # Second burn by same user — blocked (would mint irredeemable credits)
    env.burn_token.mint(to_=env.user1.address, amount=sp.nat(1), _sender=env.admin)
    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user1.address, operator=env.factory.address, token_id=sp.nat(1),
        ))],
        _sender=env.user1,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(1), sp.nat(1))]),
        _sender=env.user1,
        _valid=False, _exception="PER_ADDRESS_MAX_REACHED",
    )


@sp.add_test()
def test_burn_blocked_before_redeem_when_pending_hits_per_address_max():
    """AR-1: burn-before-redeem cannot mint credits past per_address_max slots."""
    scenario = sp.test_scenario(
        "test_burn_blocked_before_redeem_when_pending_hits_per_address_max"
    )
    env = setup_test_env(scenario)

    scenario.h1("AR-1: pending credits count toward per_address_max")

    create_campaign_and_deposit(
        scenario,
        env,
        reward_supply=sp.nat(20),
        per_address_max=sp.nat(2),
        credits_per_redeem=sp.nat(1),
    )

    env.burn_token.mint(to_=env.user1.address, amount=sp.nat(5), _sender=env.admin)
    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user1.address, operator=env.factory.address, token_id=sp.nat(0),
        ))],
        _sender=env.user1,
    )
    # First burn fills the redeem-slot budget (2 credits, max 2) — no redeem yet
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(2))]),
        _sender=env.user1,
    )
    # Further burn would strand credits — blocked even with redeem_quantity_by_user == 0
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(1))]),
        _sender=env.user1,
        _valid=False,
        _exception="PER_ADDRESS_MAX_REACHED",
    )


@sp.add_test()
def test_burn_blocked_before_redeem_when_pending_hits_total_max():
    """AR-1: burn-before-redeem cannot mint credits past total_max slots."""
    scenario = sp.test_scenario(
        "test_burn_blocked_before_redeem_when_pending_hits_total_max"
    )
    env = setup_test_env(scenario)

    scenario.h1("AR-1: outstanding credits count toward total_max")

    create_campaign_and_deposit(
        scenario,
        env,
        reward_supply=sp.nat(20),
        total_max=sp.nat(3),
        credits_per_redeem=sp.nat(1),
    )

    env.burn_token.mint(to_=env.user1.address, amount=sp.nat(5), _sender=env.admin)
    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user1.address, operator=env.factory.address, token_id=sp.nat(0),
        ))],
        _sender=env.user1,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(3))]),
        _sender=env.user1,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(1))]),
        _sender=env.user1,
        _valid=False,
        _exception="TOTAL_MAX_REACHED",
    )


@sp.add_test()
def test_burn_per_address_max_with_credits_per_redeem_gt_1():
    """AR-1: per_address_max uses floor((pending+new)/cpr) redeem slots."""
    scenario = sp.test_scenario(
        "test_burn_per_address_max_with_credits_per_redeem_gt_1"
    )
    env = setup_test_env(scenario)

    scenario.h1("AR-1: credits_per_redeem > 1 slot accounting")

    create_campaign_and_deposit(
        scenario,
        env,
        reward_supply=sp.nat(20),
        per_address_max=sp.nat(2),
        credits_per_redeem=sp.nat(2),
    )

    env.burn_token.mint(to_=env.user1.address, amount=sp.nat(10), _sender=env.admin)
    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user1.address, operator=env.factory.address, token_id=sp.nat(0),
        ))],
        _sender=env.user1,
    )
    # 4 credits → floor(4/2)=2 slots → OK at max
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(4))]),
        _sender=env.user1,
    )
    # +1 credit → floor(5/2)=2 still OK (leftover credit allowed by slot formula)
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(1))]),
        _sender=env.user1,
    )
    # +1 more → floor(6/2)=3 > 2 → blocked
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(1))]),
        _sender=env.user1,
        _valid=False,
        _exception="PER_ADDRESS_MAX_REACHED",
    )


@sp.add_test()
def test_burn_blocked_when_credits_exceed_reward_capacity():
    """AR-2: burn rejects when outstanding redeem units exceed reward_balance."""
    scenario = sp.test_scenario(
        "test_burn_blocked_when_credits_exceed_reward_capacity"
    )
    env = setup_test_env(scenario)

    scenario.h1("AR-2: reward_balance backs outstanding credits")

    # 5 reward tokens, 1 per redeem → at most 5 backed redeem units
    create_campaign_and_deposit(
        scenario,
        env,
        reward_supply=sp.nat(5),
        credits_per_redeem=sp.nat(1),
        reward_amount=sp.nat(1),
    )

    env.burn_token.mint(to_=env.user1.address, amount=sp.nat(10), _sender=env.admin)
    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user1.address, operator=env.factory.address, token_id=sp.nat(0),
        ))],
        _sender=env.user1,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(5))]),
        _sender=env.user1,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(1))]),
        _sender=env.user1,
        _valid=False,
        _exception="NO_REWARD_AVAILABLE",
    )


@sp.add_test()
def test_burn_reward_backing_with_credits_per_redeem_gt_1():
    """AR-2: floor((outstanding+new)/cpr)*reward_amount <= reward_balance."""
    scenario = sp.test_scenario(
        "test_burn_reward_backing_with_credits_per_redeem_gt_1"
    )
    env = setup_test_env(scenario)

    scenario.h1("AR-2: credits_per_redeem > 1 reward backing")

    # 2 reward units; cpr=2 → at most 4 credits that form 2 full redeems
    create_campaign_and_deposit(
        scenario,
        env,
        reward_supply=sp.nat(2),
        credits_per_redeem=sp.nat(2),
        reward_amount=sp.nat(1),
    )

    env.burn_token.mint(to_=env.user1.address, amount=sp.nat(10), _sender=env.admin)
    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user1.address, operator=env.factory.address, token_id=sp.nat(0),
        ))],
        _sender=env.user1,
    )
    # 4 credits → floor(4/2)=2 <= 2 OK
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(4))]),
        _sender=env.user1,
    )
    # +1 → floor(5/2)=2 still OK (leftover credit; no extra unit demanded)
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(1))]),
        _sender=env.user1,
    )
    # +1 → floor(6/2)=3 > 2 blocked
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(1))]),
        _sender=env.user1,
        _valid=False,
        _exception="NO_REWARD_AVAILABLE",
    )


# ================================================================
# Test 11: Time Window Validation
# ================================================================

@sp.add_test()
def test_time_window():
    """Test: Burn/Redeem respect campaign time windows."""
    scenario = sp.test_scenario("test_time_window")
    env = setup_test_env(scenario)

    scenario.h1("Time window validation")

    env.reward_token.mint(to_=env.creator.address, amount=sp.nat(10), _sender=env.admin)
    env.reward_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.creator.address, operator=env.factory.address, token_id=sp.nat(0),
        ))],
        _sender=env.creator,
    )
    env.factory.create_and_deposit(
        sp.record(
            name="Test Campaign",
            slug_base="test-campaign",
            burn_token_contract=env.burn_token.address,
            burn_items=[sp.pair(sp.nat(0), sp.nat(1))],
            credits_per_redeem=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            reward_deposit=sp.nat(10),
            start_time=sp.Some(sp.timestamp(100)),
            end_time=sp.Some(sp.timestamp(200)),
            total_max=sp.nat(0),
            per_address_max=sp.nat(0),
            redeem_fee=sp.mutez(0),
        ),
        _sender=env.creator,
    )

    env.burn_token.mint(to_=env.user1.address, amount=sp.nat(1), _sender=env.admin)
    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user1.address, operator=env.factory.address, token_id=sp.nat(0),
        ))],
        _sender=env.user1,
    )

    # Before start_time
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(1))]),
        _sender=env.user1, _now=sp.timestamp(50),
        _valid=False, _exception="CAMPAIGN_NOT_STARTED",
    )

    # After end_time
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(1))]),
        _sender=env.user1, _now=sp.timestamp(250),
        _valid=False, _exception="CAMPAIGN_ENDED",
    )

    # Within window
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(1))]),
        _sender=env.user1, _now=sp.timestamp(150),
    )
    env.factory.redeem(redeem_params(sp.nat(0)), _sender=env.user1, _now=sp.timestamp(150))

    scenario.verify(
        env.factory.get_redeem_credits(
            sp.record(campaign_id=sp.nat(0), address=env.user1.address)
        )
        == sp.nat(0)
    )


# ================================================================
# Test 12: Burn with Specific Token IDs
# ================================================================

@sp.add_test()
def test_specific_token_ids():
    """Test: Campaign with specific burn_amount_by_token_id keys rejects others."""
    scenario = sp.test_scenario("test_specific_token_ids")
    env = setup_test_env(scenario)

    scenario.h1("Specific token IDs")

    env.reward_token.mint(to_=env.creator.address, amount=sp.nat(10), _sender=env.admin)
    env.reward_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.creator.address, operator=env.factory.address, token_id=sp.nat(0),
        ))],
        _sender=env.creator,
    )
    env.factory.create_and_deposit(
        sp.record(
            name="Test Campaign",
            slug_base="test-campaign",
            burn_token_contract=env.burn_token.address,
            burn_items=[sp.pair(sp.nat(0), sp.nat(1)), sp.pair(sp.nat(1), sp.nat(1))],
            credits_per_redeem=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            reward_deposit=sp.nat(10),
            start_time=None, end_time=None,
            total_max=sp.nat(0), per_address_max=sp.nat(0),
            redeem_fee=sp.mutez(0),
        ),
        _sender=env.creator,
    )

    env.burn_token.mint(to_=env.user1.address, amount=sp.nat(1), _sender=env.admin)
    env.burn_token.mint(to_=env.user1.address, amount=sp.nat(1), _sender=env.admin)
    env.burn_token.mint(to_=env.user1.address, amount=sp.nat(1), _sender=env.admin)

    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user1.address, operator=env.factory.address, token_id=sp.nat(2),
        ))],
        _sender=env.user1,
    )

    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(2), sp.nat(1))]),
        _sender=env.user1,
        _valid=False, _exception="TOKEN_NOT_IN_CAMPAIGN",
    )

    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user1.address, operator=env.factory.address, token_id=sp.nat(0),
        ))],
        _sender=env.user1,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(1))]),
        _sender=env.user1,
    )

    scenario.verify(
        env.factory.get_redeem_credits(
            sp.record(campaign_id=sp.nat(0), address=env.user1.address)
        )
        == sp.nat(1)
    )


# ================================================================
# Test 13: Nonexistent Campaign
# ================================================================

@sp.add_test()
def test_nonexistent_campaign():
    """Test: Operations on nonexistent campaign fail."""
    scenario = sp.test_scenario("test_nonexistent_campaign")
    env = setup_test_env(scenario)

    scenario.h1("Nonexistent campaign")

    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(99), burn_items=[sp.pair(sp.nat(0), sp.nat(1))]),
        _sender=env.user1,
        _valid=False, _exception="CAMPAIGN_NOT_FOUND",
    )
    env.factory.redeem(
        redeem_params(sp.nat(99)), _sender=env.user1,
        _valid=False, _exception="CAMPAIGN_NOT_FOUND",
    )


# ================================================================
# Test 14: Views
# ================================================================

@sp.add_test()
def test_views():
    """Test: On-chain views return correct data."""
    scenario = sp.test_scenario("test_views")
    env = setup_test_env(scenario)

    scenario.h1("Views")

    scenario.verify(env.factory.get_next_campaign_id() == sp.nat(0))

    create_campaign_and_deposit(scenario, env, reward_supply=sp.nat(5))

    scenario.verify(env.factory.get_next_campaign_id() == sp.nat(1))

    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.creator == env.creator.address)
    scenario.verify(campaign.reward_balance == sp.nat(5))
    scenario.verify(campaign.burn_amount_by_token_id[sp.nat(0)] == sp.nat(1))

    scenario.verify(
        env.factory.get_redeem_credits(
            sp.record(campaign_id=sp.nat(0), address=env.user1.address)
        )
        == sp.nat(0)
    )

    scenario.verify(
        sp.is_failing(env.factory.get_campaign(sp.nat(99)))
    )


# ================================================================
# Test 16: Multiple Campaigns
# ================================================================

@sp.add_test()
def test_multiple_campaigns():
    """Test: Factory supports multiple concurrent campaigns."""
    scenario = sp.test_scenario("test_multiple_campaigns")
    env = setup_test_env(scenario)

    scenario.h1("Multiple campaigns")

    create_campaign_and_deposit(scenario, env, reward_supply=sp.nat(5))

    reward_token_id_1 = sp.nat(1)
    create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(3),
        reward_token_id=reward_token_id_1,
    )

    scenario.verify(env.factory.data.next_campaign_id == sp.nat(2))
    scenario.verify(env.factory.data.campaigns.contains(sp.nat(0)))
    scenario.verify(env.factory.data.campaigns.contains(sp.nat(1)))

    campaign0 = env.factory.get_campaign(sp.nat(0))
    campaign1 = env.factory.get_campaign(sp.nat(1))
    scenario.verify(campaign0.reward_balance == sp.nat(5))
    scenario.verify(campaign1.reward_balance == sp.nat(3))


# ================================================================
# Test 17: Withdraw Mode 0 — to creator (early close)
# ================================================================

@sp.add_test()
def test_withdraw_to_creator_early():
    """Test: Creator closes campaign early and gets tokens back."""
    scenario = sp.test_scenario("test_withdraw_to_creator_early")
    env = setup_test_env(scenario)

    scenario.h1("Withdraw mode 0: to_creator (early close)")

    create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(10),
        end_time=sp.Some(sp.timestamp(1000)),
    )

    # Creator closes early at time=50
    env.factory.withdraw(
        sp.record(campaign_id=sp.nat(0), mode=sp.nat(0)),
        _sender=env.creator, _now=sp.timestamp(50),
    )

    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.reward_balance == sp.nat(0))

    scenario.verify(
        env.reward_token.data.ledger[(env.creator.address, sp.nat(0))]
        == sp.nat(10)
    )


# ================================================================
# Test 18: Withdraw Mode 0 — to creator (during grace period)
# ================================================================

@sp.add_test()
def test_withdraw_to_creator_grace():
    """Test: Creator withdraws during grace period after natural end."""
    scenario = sp.test_scenario("test_withdraw_to_creator_grace")
    env = setup_test_env(scenario)

    scenario.h1("Withdraw mode 0: to_creator (grace period)")

    create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(10),
        end_time=sp.Some(sp.timestamp(200)),
    )

    # After end_time but within grace period
    env.factory.withdraw(
        sp.record(campaign_id=sp.nat(0), mode=sp.nat(0)),
        _sender=env.creator, _now=sp.timestamp(300),
    )

    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.reward_balance == sp.nat(0))
    scenario.verify(
        env.reward_token.data.ledger[(env.creator.address, sp.nat(0))]
        == sp.nat(10)
    )


# ================================================================
# Test 19: Withdraw Mode 1 — to community wallet
# ================================================================

@sp.add_test()
def test_withdraw_to_community():
    """Test: Creator sends remaining tokens to community wallet."""
    scenario = sp.test_scenario("test_withdraw_to_community")
    env = setup_test_env(scenario)

    scenario.h1("Withdraw mode 1: to_community")

    create_campaign_and_deposit(scenario, env, reward_supply=sp.nat(10))

    env.factory.withdraw(
        sp.record(campaign_id=sp.nat(0), mode=sp.nat(1)),
        _sender=env.creator,
    )

    scenario.verify(
        env.reward_token.data.ledger[(env.community.address, sp.nat(0))]
        == sp.nat(10)
    )
    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.reward_balance == sp.nat(0))


# ================================================================
# Test 20: Withdraw Mode 2 — burn remaining
# ================================================================

@sp.add_test()
def test_withdraw_burn_remaining():
    """Test: Creator burns remaining tokens."""
    scenario = sp.test_scenario("test_withdraw_burn_remaining")
    env = setup_test_env(scenario)

    scenario.h1("Withdraw mode 2: burn_remaining")

    create_campaign_and_deposit(scenario, env, reward_supply=sp.nat(10))

    env.factory.withdraw(
        sp.record(campaign_id=sp.nat(0), mode=sp.nat(2)),
        _sender=env.creator,
    )

    burn_address = sp.address("tz1burnburnburnburnburnburnburjAYjjX")
    scenario.verify(
        env.reward_token.data.ledger[(burn_address, sp.nat(0))]
        == sp.nat(10)
    )
    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.reward_balance == sp.nat(0))


# ================================================================
# Test 21: Withdraw — only creator can call
# ================================================================

@sp.add_test()
def test_withdraw_only_creator():
    """Test: Only campaign creator can withdraw."""
    scenario = sp.test_scenario("test_withdraw_only_creator")
    env = setup_test_env(scenario)

    scenario.h1("Withdraw — only creator")

    create_campaign_and_deposit(scenario, env, reward_supply=sp.nat(10))

    env.factory.withdraw(
        sp.record(campaign_id=sp.nat(0), mode=sp.nat(0)),
        _sender=env.user1,
        _valid=False, _exception="NOT_CREATOR",
    )

    env.factory.withdraw(
        sp.record(campaign_id=sp.nat(0), mode=sp.nat(0)),
        _sender=env.creator,
    )


# ================================================================
# Test 22: Withdraw — double withdraw fails
# ================================================================

@sp.add_test()
def test_withdraw_double_fails():
    """Test: Second withdraw fails because campaign is already closed."""
    scenario = sp.test_scenario("test_withdraw_double_fails")
    env = setup_test_env(scenario)

    scenario.h1("Double withdraw fails")

    create_campaign_and_deposit(scenario, env, reward_supply=sp.nat(10))

    env.factory.withdraw(
        sp.record(campaign_id=sp.nat(0), mode=sp.nat(0)),
        _sender=env.creator,
    )

    env.factory.withdraw(
        sp.record(campaign_id=sp.nat(0), mode=sp.nat(0)),
        _sender=env.creator,
        _valid=False, _exception="CAMPAIGN_ALREADY_CLOSED",
    )


# ================================================================
# Test 23: Withdraw — invalid mode fails
# ================================================================

@sp.add_test()
def test_withdraw_invalid_mode():
    """Test: Withdraw with invalid mode fails."""
    scenario = sp.test_scenario("test_withdraw_invalid_mode")
    env = setup_test_env(scenario)

    scenario.h1("Withdraw invalid mode")

    create_campaign_and_deposit(scenario, env, reward_supply=sp.nat(10))

    env.factory.withdraw(
        sp.record(campaign_id=sp.nat(0), mode=sp.nat(99)),
        _sender=env.creator,
        _valid=False, _exception="INVALID_WITHDRAW_MODE",
    )


# ================================================================
# Test 24: Burn after withdraw (early close) is blocked
# ================================================================

@sp.add_test()
def test_burn_after_close():
    """Test: Burn is blocked after creator closes campaign."""
    scenario = sp.test_scenario("test_burn_after_close")
    env = setup_test_env(scenario)

    scenario.h1("Burn after close is blocked")

    create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(10),
        end_time=sp.Some(sp.timestamp(1000)),
    )

    env.factory.withdraw(
        sp.record(campaign_id=sp.nat(0), mode=sp.nat(0)),
        _sender=env.creator, _now=sp.timestamp(50),
    )

    env.burn_token.mint(to_=env.user1.address, amount=sp.nat(1), _sender=env.admin)
    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user1.address, operator=env.factory.address, token_id=sp.nat(0),
        ))],
        _sender=env.user1,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(1))]),
        _sender=env.user1, _now=sp.timestamp(100),
        _valid=False, _exception="CAMPAIGN_CLOSED",
    )


# ================================================================
# Test 25: Claim expired — 3 days after natural end
# ================================================================

@sp.add_test()
def test_claim_expired():
    """Test: Anyone can claim expired rewards to community wallet after 3 days."""
    scenario = sp.test_scenario("test_claim_expired")
    env = setup_test_env(scenario)

    scenario.h1("Claim expired")

    # Campaign ends at timestamp 200
    create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(10),
        end_time=sp.Some(sp.timestamp(200)),
    )

    # Before grace period ends (200 + 259200 - 1 = 259399)
    env.factory.claim_expired(
        sp.nat(0), _sender=env.user1, _now=sp.timestamp(259399),
        _valid=False, _exception="GRACE_PERIOD_NOT_ELAPSED",
    )

    # At exactly 3 days after end (200 + 259200 = 259400)
    env.factory.claim_expired(
        sp.nat(0), _sender=env.user1, _now=sp.timestamp(259400),
    )

    scenario.verify(
        env.reward_token.data.ledger[(env.community.address, sp.nat(0))]
        == sp.nat(10)
    )
    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.reward_balance == sp.nat(0))


# ================================================================
# Test 26: Claim expired — no end_time defined
# ================================================================

@sp.add_test()
def test_claim_expired_no_end_time():
    """Test: Claim expired fails if campaign has no end_time."""
    scenario = sp.test_scenario("test_claim_expired_no_end_time")
    env = setup_test_env(scenario)

    scenario.h1("Claim expired — no end time")

    create_campaign_and_deposit(scenario, env, reward_supply=sp.nat(10))

    env.factory.claim_expired(
        sp.nat(0), _sender=env.user1, _now=sp.timestamp(999999999),
        _valid=False, _exception="NO_END_TIME_DEFINED",
    )


# ================================================================
# Test 27: Claim expired — after creator withdraw (no leftover)
# ================================================================

@sp.add_test()
def test_claim_expired_after_full_withdraw():
    """Test: after creator withdraws everything (no credits), claim_expired gets NO_BALANCE."""
    scenario = sp.test_scenario("test_claim_expired_after_full_withdraw")
    env = setup_test_env(scenario)

    scenario.h1("Claim expired — full withdraw leaves nothing")

    create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(10),
        end_time=sp.Some(sp.timestamp(200)),
    )

    env.factory.withdraw(
        sp.record(campaign_id=sp.nat(0), mode=sp.nat(0)),
        _sender=env.creator, _now=sp.timestamp(100),
    )

    env.factory.claim_expired(
        sp.nat(0), _sender=env.user1, _now=sp.timestamp(100 + 259200),
        _valid=False, _exception="NO_BALANCE",
    )


# ================================================================
# Test 27b: After creator close — redeem in grace, then claim leftover
# ================================================================

@sp.add_test()
def test_claim_expired_after_creator_close_with_credits():
    """Creator withdraw starts grace; user may redeem in window; leftover → community."""
    scenario = sp.test_scenario("test_claim_expired_after_creator_close_with_credits")
    env = setup_test_env(scenario)

    scenario.h1("Creator close → grace redeem → claim leftover")

    create_campaign_and_deposit(scenario, env, reward_supply=sp.nat(10))
    mint_and_burn(scenario, env, env.user1, sp.nat(0))

    # Second burn on same burn token id 0
    env.burn_token.mint_existing(
        to_=env.user2.address, token_id=sp.nat(0), amount=sp.nat(1), _sender=env.admin
    )
    env.burn_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=env.user2.address,
                    operator=env.factory.address,
                    token_id=sp.nat(0),
                )
            )
        ],
        _sender=env.user2,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(1))]),
        _sender=env.user2,
    )

    close_at = sp.timestamp(500)
    env.factory.withdraw(
        sp.record(campaign_id=sp.nat(0), mode=sp.nat(0)),
        _sender=env.creator, _now=close_at,
    )

    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.reward_balance == sp.nat(2))
    scenario.verify(campaign.credits_outstanding == sp.nat(2))

    # During grace: claim too early
    env.factory.claim_expired(
        sp.nat(0), _sender=env.user1, _now=sp.timestamp(500 + 259199),
        _valid=False, _exception="GRACE_PERIOD_NOT_ELAPSED",
    )

    # During grace: user1 redeems
    env.factory.redeem(
        redeem_params(sp.nat(0)),
        _sender=env.user1, _now=sp.timestamp(500 + 1000),
    )

    # After grace: redeem blocked; leftover (user2 credit) → community
    env.factory.redeem(
        redeem_params(sp.nat(0)),
        _sender=env.user2, _now=sp.timestamp(500 + 259200),
        _valid=False, _exception="CAMPAIGN_CLOSED",
    )

    env.factory.claim_expired(
        sp.nat(0), _sender=env.user1, _now=sp.timestamp(500 + 259200),
    )

    scenario.verify(
        env.reward_token.data.ledger[(env.community.address, sp.nat(0))]
        == sp.nat(1)
    )
    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.reward_balance == sp.nat(0))


# ================================================================
# Test 28: Set Community Wallet
# ================================================================

@sp.add_test()
def test_set_community_wallet():
    """Test: Admin can change community wallet; non-admin cannot."""
    scenario = sp.test_scenario("test_set_community_wallet")
    env = setup_test_env(scenario)

    scenario.h1("Set community wallet")

    new_wallet = sp.test_account("new_community")

    env.factory.set_community_wallet(
        new_wallet.address, _sender=env.creator,
        _valid=False, _exception="NOT_PLATFORM_WALLET",
    )

    env.factory.set_community_wallet(
        new_wallet.address, _sender=env.admin,
    )
    scenario.verify(env.factory.data.community_wallet == new_wallet.address)


# ================================================================
# Test 29: Set Platform Fee
# ================================================================

@sp.add_test()
def test_set_platform_fee():
    """Test: Admin can change platform fee; non-admin cannot."""
    scenario = sp.test_scenario("test_set_platform_fee")
    env = setup_test_env(scenario, platform_fee=sp.tez(1))

    scenario.h1("Set platform fee")

    scenario.verify(env.factory.data.platform_fee == sp.tez(1))

    env.factory.set_platform_fee(
        sp.tez(2), _sender=env.creator,
        _valid=False, _exception="NOT_PLATFORM_WALLET",
    )

    env.factory.set_platform_fee(sp.tez(2), _sender=env.admin)
    scenario.verify(env.factory.data.platform_fee == sp.tez(2))



@sp.add_test()
def test_auto_close_on_exhaust():
    """Test: Campaign auto-closes when all reward tokens are redeemed."""
    scenario = sp.test_scenario("test_auto_close_on_exhaust")
    env = setup_test_env(scenario)

    scenario.h1("Auto-close on token exhaustion")

    # Campaign with exactly 1 reward
    create_campaign_and_deposit(scenario, env, reward_supply=sp.nat(1))

    mint_and_burn(scenario, env, env.user1, sp.nat(0))
    env.factory.redeem(redeem_params(sp.nat(0)), _sender=env.user1)

    # Verify: campaign is now closed (ended_at is set)
    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.reward_balance == sp.nat(0))

    # Burn should fail — campaign is closed
    env.burn_token.mint(to_=env.user2.address, amount=sp.nat(1), _sender=env.admin)
    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user2.address, operator=env.factory.address, token_id=sp.nat(1),
        ))],
        _sender=env.user2,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(1), sp.nat(1))]),
        _sender=env.user2,
        _valid=False, _exception="CAMPAIGN_CLOSED",
    )


# ================================================================
# Test 32: Withdraw on campaign without end_time (early close)
# ================================================================

@sp.add_test()
def test_withdraw_no_end_time():
    """Test: Creator can early-close campaign without end_time."""
    scenario = sp.test_scenario("test_withdraw_no_end_time")
    env = setup_test_env(scenario)

    scenario.h1("Withdraw — no end_time (early close)")

    create_campaign_and_deposit(scenario, env, reward_supply=sp.nat(10))

    # Creator can close and withdraw to self
    env.factory.withdraw(
        sp.record(campaign_id=sp.nat(0), mode=sp.nat(0)),
        _sender=env.creator,
    )

    scenario.verify(
        env.reward_token.data.ledger[(env.creator.address, sp.nat(0))]
        == sp.nat(10)
    )
    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.reward_balance == sp.nat(0))


# ================================================================
# Test 33: View get_platform_fee
# ================================================================

@sp.add_test()
def test_get_platform_fee():
    """Test: get_platform_fee view returns current fee."""
    scenario = sp.test_scenario("test_get_platform_fee")
    env = setup_test_env(scenario, platform_fee=sp.tez(3))

    scenario.h1("View: get_platform_fee")

    # Initial value
    fee = env.factory.get_platform_fee()
    scenario.verify(fee == sp.tez(3))

    # Admin updates fee
    env.factory.set_platform_fee(sp.tez(7), _sender=env.admin)
    fee = env.factory.get_platform_fee()
    scenario.verify(fee == sp.tez(7))

    # Set to zero
    env.factory.set_platform_fee(sp.mutez(0), _sender=env.admin)
    fee = env.factory.get_platform_fee()
    scenario.verify(fee == sp.mutez(0))


# ================================================================
# Test 34: Withdraw excess tez
# ================================================================

@sp.add_test()
def test_recover_tez():
    """Test: Admin can withdraw stuck tez; non-admin cannot."""
    scenario = sp.test_scenario("test_recover_tez")
    env = setup_test_env(scenario, platform_fee=sp.tez(5))

    scenario.h1("Withdraw excess tez")

    # Create a campaign sending the exact fee
    create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(10), platform_fee=sp.tez(5),
    )

    # Non-admin cannot withdraw
    env.factory.recover_tez(
        _sender=env.creator,
        _valid=False,
        _exception="NOT_PLATFORM_WALLET",
    )

    # If contract balance is 0 after forwarding fee, no excess to withdraw
    # (fee was already forwarded to platform_wallet in create_and_deposit)
    env.factory.recover_tez(
        _sender=env.admin,
        _valid=False,
        _exception="NO_EXCESS_TEZ",
    )


# ================================================================
# Test 35: Withdraw stuck tokens
# ================================================================

@sp.add_test()
def test_recover_tokens():
    """Test: Admin can withdraw FA2 tokens stuck in the contract; non-admin cannot."""
    scenario = sp.test_scenario("test_recover_tokens")
    env = setup_test_env(scenario)

    scenario.h1("Withdraw stuck tokens")

    # Mint token_id 0 to creator (for potential campaign), token_id 1 to factory (stuck)
    env.reward_token.mint(to_=env.creator.address, amount=sp.nat(10), _sender=env.admin)
    env.reward_token.mint(to_=env.factory.address, amount=sp.nat(5), _sender=env.admin)

    # Factory has 5 of token_id 1 (stuck - not part of any campaign)
    scenario.verify(
        env.reward_token.get_balance(
            sp.record(owner=env.factory.address, token_id=sp.nat(1))
        )
        == 5
    )

    # Non-admin cannot withdraw
    env.factory.recover_tokens(
        sp.record(
            contract_address=env.reward_token.address,
            token_id=sp.nat(1),
            amount=sp.nat(3),
            destination=env.admin.address,
        ),
        _sender=env.creator,
        _valid=False,
        _exception="NOT_PLATFORM_WALLET",
    )

    # Admin withdraws 3 tokens to platform_wallet
    env.factory.recover_tokens(
        sp.record(
            contract_address=env.reward_token.address,
            token_id=sp.nat(1),
            amount=sp.nat(3),
            destination=env.admin.address,
        ),
        _sender=env.admin,
    )

    scenario.verify(
        env.reward_token.get_balance(
            sp.record(owner=env.admin.address, token_id=sp.nat(1))
        )
        == 3
    )
    scenario.verify(
        env.reward_token.get_balance(
            sp.record(owner=env.factory.address, token_id=sp.nat(1))
        )
        == 2
    )

    # AMOUNT_EXCEEDS_UNLOCKED_BALANCE: factory has 2 (all unlocked), admin tries to withdraw 5
    env.factory.recover_tokens(
        sp.record(
            contract_address=env.reward_token.address,
            token_id=sp.nat(1),
            amount=sp.nat(5),
            destination=env.admin.address,
        ),
        _sender=env.admin,
        _valid=False,
        _exception="AMOUNT_EXCEEDS_UNLOCKED_BALANCE",
    )

    # Withdraw exact remaining balance (2) — should succeed
    env.factory.recover_tokens(
        sp.record(
            contract_address=env.reward_token.address,
            token_id=sp.nat(1),
            amount=sp.nat(2),
            destination=env.admin.address,
        ),
        _sender=env.admin,
    )

    scenario.verify(
        env.reward_token.get_balance(
            sp.record(owner=env.admin.address, token_id=sp.nat(1))
        )
        == 5
    )
    scenario.verify(
        env.reward_token.get_balance(
            sp.record(owner=env.factory.address, token_id=sp.nat(1))
        )
        == 0
    )

    # Zero amount fails
    env.factory.recover_tokens(
        sp.record(
            contract_address=env.reward_token.address,
            token_id=sp.nat(1),
            amount=sp.nat(0),
            destination=env.admin.address,
        ),
        _sender=env.admin,
        _valid=False,
        _exception="ZERO_AMOUNT",
    )


# ================================================================
# Test 36: Exact fee enforcement — WRONG_FEE_AMOUNT
# ================================================================

@sp.add_test()
def test_exact_fee_enforcement():
    """Test: Sending more or less than platform_fee fails."""
    scenario = sp.test_scenario("test_exact_fee_enforcement")
    env = setup_test_env(scenario, platform_fee=sp.tez(2))

    scenario.h1("Exact fee enforcement")

    env.reward_token.mint(
        to_=env.creator.address, amount=sp.nat(10), _sender=env.admin
    )
    env.reward_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.creator.address,
            operator=env.factory.address,
            token_id=sp.nat(0),
        ))],
        _sender=env.creator,
    )

    campaign_params = sp.record(
        name="Test Campaign",
        slug_base="test-campaign",
        burn_token_contract=env.burn_token.address,
        burn_items=[sp.pair(sp.nat(0), sp.nat(1))],
        credits_per_redeem=sp.nat(1),
        reward_token_contract=env.reward_token.address,
        reward_token_id=sp.nat(0),
        reward_amount=sp.nat(1),
        reward_deposit=sp.nat(10),
        start_time=None,
        end_time=None,
        total_max=sp.nat(0),
        per_address_max=sp.nat(0),
        redeem_fee=sp.mutez(0),
    )

    # Less than fee
    env.factory.create_and_deposit(
        campaign_params,
        _sender=env.creator,
        _amount=sp.tez(1),
        _valid=False,
        _exception="WRONG_FEE_AMOUNT",
    )

    # More than fee
    env.factory.create_and_deposit(
        campaign_params,
        _sender=env.creator,
        _amount=sp.tez(3),
        _valid=False,
        _exception="WRONG_FEE_AMOUNT",
    )

    # Exact fee — succeeds
    env.factory.create_and_deposit(
        campaign_params,
        _sender=env.creator,
        _amount=sp.tez(2),
    )

    scenario.verify(env.factory.data.campaigns.contains(sp.nat(0)))


# ================================================================
# Test 37: recover_tokens respects locked_tokens
# ================================================================

@sp.add_test()
def test_recover_tokens_respects_locked():
    """Test: recover_tokens cannot drain tokens committed to active campaigns."""
    scenario = sp.test_scenario("test_recover_tokens_respects_locked")
    env = setup_test_env(scenario)

    scenario.h1("recover_tokens: locked tokens protected")

    # Step 1: Creator deposits 10 reward tokens into a campaign (token_id 0)
    # After create_and_deposit: locked_tokens[(reward_token, 0)] = 10
    create_campaign_and_deposit(scenario, env, reward_supply=sp.nat(10))

    # Step 2: Admin mints 3 extra tokens of token_id 0 directly to factory (simulating accidental send)
    # Total balance of (reward_token, 0) in factory = 10 + 3 = 13
    # But locked = 10 → available = 3
    env.reward_token.mint_existing(
        to_=env.factory.address,
        token_id=sp.nat(0),
        amount=sp.nat(3),
        _sender=env.admin,
    )

    scenario.verify(
        env.reward_token.data.ledger[(env.factory.address, sp.nat(0))]
        == sp.nat(13)
    )

    # Step 3: Withdrawing 3 (the unlocked surplus) succeeds
    env.factory.recover_tokens(
        sp.record(
            contract_address=env.reward_token.address,
            token_id=sp.nat(0),
            amount=sp.nat(3),
            destination=env.admin.address,
        ),
        _sender=env.admin,
    )

    scenario.verify(
        env.reward_token.data.ledger[(env.admin.address, sp.nat(0))]
        == sp.nat(3)
    )
    # Factory now has exactly 10 (the locked campaign rewards)
    scenario.verify(
        env.reward_token.data.ledger[(env.factory.address, sp.nat(0))]
        == sp.nat(10)
    )

    # Step 4: Attempting to withdraw even 1 more token fails — all remaining are locked
    env.factory.recover_tokens(
        sp.record(
            contract_address=env.reward_token.address,
            token_id=sp.nat(0),
            amount=sp.nat(1),
            destination=env.admin.address,
        ),
        _sender=env.admin,
        _valid=False,
        _exception="AMOUNT_EXCEEDS_UNLOCKED_BALANCE",
    )



# ================================================================
# Test 38: Redeem fee must be exact (C-2 fix)
# ================================================================

@sp.add_test()
def test_redeem_fee_must_be_exact():
    """Test: Sending more or less tez than the exact redeem_fee is rejected."""
    scenario = sp.test_scenario("test_redeem_fee_must_be_exact")
    env = setup_test_env(scenario)

    scenario.h1("Redeem fee: overpay and underpay rejected")

    # Campaign with redeem_fee = 1 tez
    create_campaign_and_deposit(scenario, env, redeem_fee=sp.tez(1))
    mint_and_burn(scenario, env, env.user1, sp.nat(0))

    # Overpay: 2 tez instead of 1 - should fail
    env.factory.redeem(
        redeem_params(sp.nat(0)),
        _sender=env.user1,
        _amount=sp.tez(2),
        _valid=False,
        _exception="INCORRECT_REDEEM_FEE",
    )

    # Underpay: 0.5 tez instead of 1 - should fail
    env.factory.redeem(
        redeem_params(sp.nat(0)),
        _sender=env.user1,
        _amount=sp.mutez(500000),
        _valid=False,
        _exception="INCORRECT_REDEEM_FEE",
    )

    # Exact: 1 tez - should succeed
    env.factory.redeem(redeem_params(sp.nat(0)), _sender=env.user1, _amount=sp.tez(1))

    scenario.verify(
        env.reward_token.data.ledger[(env.user1.address, sp.nat(0))] == sp.nat(1)
    )


# ================================================================
# Test 39: burn_batch blocked when total_max already reached (H-1 fix)
# ================================================================

@sp.add_test()
def test_burn_batch_blocked_when_total_max_reached():
    """Test: burn_batch fails with TOTAL_MAX_REACHED if total_max is hit but reward_balance > 0."""
    scenario = sp.test_scenario("test_burn_batch_blocked_when_total_max_reached")
    env = setup_test_env(scenario)

    scenario.h1("H-1: burn_batch blocked after total_max reached")

    # Campaign: total_max=1, reward_amount=1, reward_balance=10
    # After 1 redeem: redeem_quantity_total=1==total_max, but reward_balance=9 (no auto-close)
    create_campaign_and_deposit(
        scenario, env,
        total_max=sp.nat(1),
        reward_supply=sp.nat(10),
        reward_amount=sp.nat(1),
    )

    # user1 burns and redeems — redeem_quantity_total reaches total_max
    mint_and_burn(scenario, env, env.user1, sp.nat(0))
    env.factory.redeem(redeem_params(sp.nat(0)), _sender=env.user1)

    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.redeem_quantity_total == sp.nat(1))
    # Campaign is NOT closed — reward_balance still 9
    scenario.verify(campaign.reward_balance == sp.nat(9))

    # user2 tries to burn — should now fail with TOTAL_MAX_REACHED
    env.burn_token.mint(
        to_=env.user2.address, amount=sp.nat(10), _sender=env.admin
    )
    env.burn_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=env.user2.address,
                    operator=env.factory.address,
                    token_id=sp.nat(0),
                )
            )
        ],
        _sender=env.user2,
    )
    env.factory.burn_batch(
        sp.record(
            campaign_id=sp.nat(0),
            burn_items=[sp.pair(sp.nat(0), sp.nat(1))],
        ),
        _sender=env.user2,
        _valid=False,
        _exception="TOTAL_MAX_REACHED",
    )



# ================================================================
# Test 40: redeem after withdraw preserves committed rewards (H-2/M-4 fix)
# ================================================================

@sp.add_test()
def test_redeem_blocked_after_withdraw():
    """After creator withdraw, pending credits redeemable only within grace_period."""
    scenario = sp.test_scenario("test_redeem_blocked_after_withdraw")
    env = setup_test_env(scenario)

    scenario.h1("Redeem after withdraw — grace window")

    create_campaign_and_deposit(scenario, env, reward_supply=sp.nat(10))
    mint_and_burn(scenario, env, env.user1, sp.nat(0))

    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.credits_outstanding == sp.nat(1))

    close_at = sp.timestamp(1000)
    env.factory.withdraw(
        sp.record(campaign_id=sp.nat(0), mode=sp.nat(0)),
        _sender=env.creator, _now=close_at,
    )

    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.ended_at.is_some())
    scenario.verify(campaign.reward_balance == sp.nat(1))

    # Within grace: redeem OK
    env.factory.redeem(
        redeem_params(sp.nat(0)),
        _sender=env.user1, _now=sp.timestamp(1000 + 100),
    )
    scenario.verify(
        env.reward_token.data.ledger[(env.user1.address, sp.nat(0))] == sp.nat(1)
    )

    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.credits_outstanding == sp.nat(0))
    scenario.verify(campaign.reward_balance == sp.nat(0))

    env.factory.redeem(
        redeem_params(sp.nat(0)),
        _sender=env.user1,
        _now=sp.timestamp(1000 + 200),
        _valid=False,
        _exception="CAMPAIGN_CLOSED",
    )


# ================================================================
# Test 40b: withdraw commitment uses credits_per_redeem (F-2 fix)
# ================================================================

@sp.add_test()
def test_withdraw_commitment_uses_credits_per_redeem():
    """F-2: committed = floor(credits_outstanding / credits_per_redeem) * reward_amount."""
    scenario = sp.test_scenario("test_withdraw_commitment_uses_credits_per_redeem")
    env = setup_test_env(scenario)

    scenario.h1("F-2: withdraw commitment respects credits_per_redeem")

    # 2 credits per redeem, 10 tokens per redeem, deposit 50
    create_campaign_and_deposit(
        scenario,
        env,
        reward_supply=sp.nat(50),
        credits_per_redeem=sp.nat(2),
        reward_amount=sp.nat(10),
    )
    # 3 credits → floor(3/2)=1 redeemable unit → committed=10 (not 30)
    mint_and_burn(scenario, env, env.user1, sp.nat(0), amount=sp.nat(3))

    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.credits_outstanding == sp.nat(3))

    env.factory.withdraw(
        sp.record(campaign_id=sp.nat(0), mode=sp.nat(0)),
        _sender=env.creator,
        _now=sp.timestamp(1000),
    )

    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.reward_balance == sp.nat(10))
    scenario.verify(
        env.reward_token.data.ledger[(env.creator.address, sp.nat(0))] == sp.nat(40)
    )

    # One full redeem within grace; leftover credit does not unlock extra tokens
    env.factory.redeem(
        redeem_params(sp.nat(0), quantity=sp.nat(1)),
        _sender=env.user1,
        _now=sp.timestamp(1100),
    )
    scenario.verify(
        env.reward_token.data.ledger[(env.user1.address, sp.nat(0))] == sp.nat(10)
    )
    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.reward_balance == sp.nat(0))
    scenario.verify(campaign.credits_outstanding == sp.nat(1))


@sp.add_test()
def test_withdraw_not_overlocked_when_credits_per_redeem_gt_1():
    """F-2: old credits*reward_amount formula would leave nothing withdrawable."""
    scenario = sp.test_scenario("test_withdraw_not_overlocked_when_credits_per_redeem_gt_1")
    env = setup_test_env(scenario)

    scenario.h1("F-2: withdraw succeeds when old formula would over-lock")

    # deposit 20, reward_amount 10, credits_per_redeem 2, burn 2 credits
    # Old: committed=20 → available=0 → NO_WITHDRAWABLE_BALANCE
    # New: committed=10 → available=10
    create_campaign_and_deposit(
        scenario,
        env,
        reward_supply=sp.nat(20),
        credits_per_redeem=sp.nat(2),
        reward_amount=sp.nat(10),
    )
    mint_and_burn(scenario, env, env.user1, sp.nat(0), amount=sp.nat(2))

    env.factory.withdraw(
        sp.record(campaign_id=sp.nat(0), mode=sp.nat(0)),
        _sender=env.creator,
        _now=sp.timestamp(1000),
    )

    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.reward_balance == sp.nat(10))
    scenario.verify(
        env.reward_token.data.ledger[(env.creator.address, sp.nat(0))] == sp.nat(10)
    )


# ================================================================
# Test 41: propose_platform_wallet / accept_platform_wallet two-step transfer (M-1 fix)
# ================================================================

@sp.add_test()
def test_propose_accept_platform_wallet():
    """Test: two-step platform_wallet transfer via propose + accept."""
    scenario = sp.test_scenario("test_propose_accept_platform_wallet")
    env = setup_test_env(scenario)

    scenario.h1("M-1: two-step platform_wallet transfer")

    new_admin = sp.test_account("new_admin")

    # Non platform_wallet cannot propose
    env.factory.propose_platform_wallet(
        new_admin.address,
        _sender=env.user1,
        _valid=False,
        _exception="NOT_PLATFORM_WALLET",
    )

    # Current platform_wallet proposes a new one
    env.factory.propose_platform_wallet(new_admin.address, _sender=env.admin)
    scenario.verify(env.factory.data.pending_platform_wallet == sp.Some(new_admin.address))
    # Current platform_wallet is still active
    scenario.verify(env.factory.data.platform_wallet == env.admin.address)

    # Wrong account cannot accept
    env.factory.accept_platform_wallet(
        _sender=env.user1,
        _valid=False,
        _exception="NOT_PENDING_PLATFORM_WALLET",
    )

    # Proposed address accepts — transfer completes
    env.factory.accept_platform_wallet(_sender=new_admin)
    scenario.verify(env.factory.data.platform_wallet == new_admin.address)
    scenario.verify(~env.factory.data.pending_platform_wallet.is_some())

    # Old platform_wallet can no longer call privileged entrypoints
    env.factory.set_platform_fee(
        sp.mutez(999),
        _sender=env.admin,
        _valid=False,
        _exception="NOT_PLATFORM_WALLET",
    )

    # New platform_wallet can
    env.factory.set_platform_fee(sp.mutez(999), _sender=new_admin)
    scenario.verify(env.factory.data.platform_fee == sp.mutez(999))


@sp.add_test()
def test_accept_platform_wallet_without_propose_fails():
    """Test: accept_platform_wallet fails if no pending wallet has been set."""
    scenario = sp.test_scenario("test_accept_platform_wallet_without_propose_fails")
    env = setup_test_env(scenario)

    scenario.h1("M-1: accept_platform_wallet fails with NO_PENDING_PLATFORM_WALLET")

    env.factory.accept_platform_wallet(
        _sender=env.admin,
        _valid=False,
        _exception="NO_PENDING_PLATFORM_WALLET",
    )


# ================================================================
# Test 43: deposit must be exact multiple of reward_amount (M-5 fix)
# ================================================================

@sp.add_test()
def test_deposit_must_be_multiple_of_reward_amount():
    """Test: create_and_deposit rejects reward_deposit that is not a multiple of reward_amount."""
    scenario = sp.test_scenario("test_deposit_must_be_multiple_of_reward_amount")
    env = setup_test_env(scenario)

    scenario.h1("M-5: deposit must be a multiple of reward_amount")

    # Mint tokens and approve factory as operator
    env.reward_token.mint(
        to_=env.creator.address, amount=sp.nat(100), _sender=env.admin
    )
    env.reward_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.creator.address,
            operator=env.factory.address,
            token_id=sp.nat(0),
        ))],
        _sender=env.creator,
    )

    campaign_params_invalid = sp.record(
        name="Test Campaign",
        slug_base="test-campaign",
        burn_token_contract=env.burn_token.address,
        burn_items=[sp.pair(sp.nat(0), sp.nat(1))],
        credits_per_redeem=sp.nat(1),
        reward_token_contract=env.reward_token.address,
        reward_token_id=sp.nat(0),
        reward_amount=sp.nat(3),
        reward_deposit=sp.nat(11),  # 11 % 3 != 0 → invalid
        start_time=None,
        end_time=None,
        total_max=sp.nat(0),
        per_address_max=sp.nat(0),
        redeem_fee=sp.mutez(0),
    )

    # 11 is not a multiple of 3 → must fail
    env.factory.create_and_deposit(
        campaign_params_invalid,
        _sender=env.creator,
        _valid=False,
        _exception="DEPOSIT_NOT_MULTIPLE_OF_REWARD",
    )

    # 9 is a multiple of 3 → must succeed
    env.factory.create_and_deposit(
        sp.record(
            name="Test Campaign",
            slug_base="test-campaign",
            burn_token_contract=env.burn_token.address,
            burn_items=[sp.pair(sp.nat(0), sp.nat(1))],
            credits_per_redeem=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(3),
            reward_deposit=sp.nat(9),
            start_time=None,
            end_time=None,
            total_max=sp.nat(0),
            per_address_max=sp.nat(0),
            redeem_fee=sp.mutez(0),
        ),
        _sender=env.creator,
    )

    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.reward_balance == sp.nat(9))
    scenario.verify(campaign.reward_amount == sp.nat(3))


# ================================================================
# Test 44: Fee Split Rounding Edge Cases (L-6 Fix)
# ================================================================

@sp.add_test()
def test_fee_split_rounding_edge_cases():
    """Test: Fee split rounding with odd numbers and remainders to ensure no tez traps."""
    scenario = sp.test_scenario("test_fee_split_rounding_edge_cases")
    env = setup_test_env(scenario)

    scenario.h1("L-6: Fee split with odd mutez values (single campaign smoke test)")

    # Multiple sequential campaigns reuse mint_and_burn in ways that collide with FA2TestToken
    # incremental mint ids — exercise rounding via one creator redemption fee tier instead.

    create_campaign_and_deposit(scenario, env, redeem_fee=sp.mutez(10))
    mint_and_burn(scenario, env, env.user1, sp.nat(0))

    scenario.h2("Redeem with exact fee")

    scenario.verify(env.factory.balance == sp.mutez(0))

    env.factory.redeem(redeem_params(sp.nat(0)), _sender=env.user1, _amount=sp.mutez(10))
    scenario.verify(env.factory.balance == sp.mutez(0))


# ================================================================
# Campaign name + slug (on-chain)
# ================================================================

@sp.add_test()
def test_campaign_slug_valid_and_lookup():
    """Valid slug_base stores {base}-id{N}; get_campaign_by_slug resolves it."""
    scenario = sp.test_scenario("test_campaign_slug_valid_and_lookup")
    env = setup_test_env(scenario)

    create_campaign_and_deposit(
        scenario, env, name="Summer Drop", slug_base="summer-drop",
    )
    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.slug == "summer-drop-id0")
    scenario.verify(campaign.name == "Summer Drop")
    by_slug = env.factory.get_campaign_by_slug("summer-drop-id0")
    scenario.verify(by_slug.slug == "summer-drop-id0")
    scenario.verify(env.factory.get_campaign_id_by_slug("summer-drop-id0") == sp.nat(0))


@sp.add_test()
def test_campaign_slug_same_base_distinct_ids():
    """Same slug_base twice → distinct final slugs via -idN."""
    scenario = sp.test_scenario("test_campaign_slug_same_base_distinct_ids")
    env = setup_test_env(scenario)

    create_campaign_and_deposit(
        scenario, env, name="Drop A", slug_base="shared-base",
    )
    create_campaign_and_deposit(
        scenario,
        env,
        name="Drop B",
        slug_base="shared-base",
        reward_mint_existing=True,
        reward_token_id=sp.nat(0),
    )
    c0 = env.factory.get_campaign(sp.nat(0))
    c1 = env.factory.get_campaign(sp.nat(1))
    scenario.verify(c0.slug == "shared-base-id0")
    scenario.verify(c1.slug == "shared-base-id1")
    scenario.verify(env.factory.get_campaign_id_by_slug("shared-base-id1") == sp.nat(1))


@sp.add_test()
def test_campaign_slug_base_invalid():
    """Invalid slug_base shapes revert with INVALID_SLUG_BASE."""
    scenario = sp.test_scenario("test_campaign_slug_base_invalid")
    env = setup_test_env(scenario)

    env.reward_token.mint(
        to_=env.creator.address, amount=sp.nat(10), _sender=env.admin
    )
    env.reward_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=env.creator.address,
                    operator=env.factory.address,
                    token_id=sp.nat(0),
                )
            )
        ],
        _sender=env.creator,
    )

    def bad_create(slug_base):
        env.factory.create_and_deposit(
            sp.record(
                name="Bad",
                slug_base=slug_base,
                burn_token_contract=env.burn_token.address,
                burn_items=[sp.pair(sp.nat(0), sp.nat(1))],
                credits_per_redeem=sp.nat(1),
                reward_token_contract=env.reward_token.address,
                reward_token_id=sp.nat(0),
                reward_amount=sp.nat(1),
                reward_deposit=sp.nat(10),
                start_time=None,
                end_time=None,
                total_max=sp.nat(0),
                per_address_max=sp.nat(0),
                redeem_fee=sp.mutez(0),
            ),
            _sender=env.creator,
            _valid=False,
        )

    scenario.h2("uppercase")
    bad_create("BadSlug")
    scenario.h2("double hyphen")
    bad_create("bad--slug")
    scenario.h2("too short")
    bad_create("ab")
    scenario.h2("ends with -id")
    bad_create("foo-id")
    scenario.h2("leading hyphen")
    bad_create("-bad")
    scenario.h2("empty name")
    env.factory.create_and_deposit(
        sp.record(
            name="",
            slug_base="valid-slug",
            burn_token_contract=env.burn_token.address,
            burn_items=[sp.pair(sp.nat(0), sp.nat(1))],
            credits_per_redeem=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            reward_deposit=sp.nat(10),
            start_time=None,
            end_time=None,
            total_max=sp.nat(0),
            per_address_max=sp.nat(0),
            redeem_fee=sp.mutez(0),
        ),
        _sender=env.creator,
        _valid=False,
    )


# ================================================================
# Configurable burn list caps (create + burn_batch)
# ================================================================

@sp.add_test()
def test_set_max_create_burn_items():
    """Test: platform_wallet can set create burn-items cap in 1..20."""
    scenario = sp.test_scenario("test_set_max_create_burn_items")
    env = setup_test_env(scenario)

    scenario.h1("set_max_create_burn_items")
    scenario.verify(env.factory.data.max_create_burn_items == sp.nat(20))

    env.factory.set_max_create_burn_items(
        sp.nat(5), _sender=env.creator,
        _valid=False, _exception="NOT_PLATFORM_WALLET",
    )
    env.factory.set_max_create_burn_items(
        sp.nat(0), _sender=env.admin,
        _valid=False, _exception="MAX_BURN_ITEMS_OUT_OF_RANGE",
    )
    env.factory.set_max_create_burn_items(
        sp.nat(21), _sender=env.admin,
        _valid=False, _exception="MAX_BURN_ITEMS_OUT_OF_RANGE",
    )
    env.factory.set_max_create_burn_items(sp.nat(5), _sender=env.admin)
    scenario.verify(env.factory.data.max_create_burn_items == sp.nat(5))
    scenario.verify(env.factory.get_max_create_burn_items() == sp.nat(5))


@sp.add_test()
def test_set_max_burn_batch_items():
    """Test: platform_wallet can set burn_batch items cap in 1..20."""
    scenario = sp.test_scenario("test_set_max_burn_batch_items")
    env = setup_test_env(scenario)

    scenario.h1("set_max_burn_batch_items")
    scenario.verify(env.factory.data.max_burn_batch_items == sp.nat(20))

    env.factory.set_max_burn_batch_items(
        sp.nat(3), _sender=env.user1,
        _valid=False, _exception="NOT_PLATFORM_WALLET",
    )
    env.factory.set_max_burn_batch_items(
        sp.nat(0), _sender=env.admin,
        _valid=False, _exception="MAX_BURN_ITEMS_OUT_OF_RANGE",
    )
    env.factory.set_max_burn_batch_items(
        sp.nat(21), _sender=env.admin,
        _valid=False, _exception="MAX_BURN_ITEMS_OUT_OF_RANGE",
    )
    env.factory.set_max_burn_batch_items(sp.nat(3), _sender=env.admin)
    scenario.verify(env.factory.data.max_burn_batch_items == sp.nat(3))
    scenario.verify(env.factory.get_max_burn_batch_items() == sp.nat(3))


@sp.add_test()
def test_set_max_redeem_quantity():
    """Test: platform_wallet can set redeem quantity cap in 1..20."""
    scenario = sp.test_scenario("test_set_max_redeem_quantity")
    env = setup_test_env(scenario)

    scenario.h1("set_max_redeem_quantity")
    scenario.verify(env.factory.data.max_redeem_quantity == sp.nat(20))
    scenario.verify(env.factory.get_max_redeem_quantity() == sp.nat(20))

    env.factory.set_max_redeem_quantity(
        sp.nat(5), _sender=env.creator,
        _valid=False, _exception="NOT_PLATFORM_WALLET",
    )
    env.factory.set_max_redeem_quantity(
        sp.nat(0), _sender=env.admin,
        _valid=False, _exception="MAX_REDEEM_QUANTITY_OUT_OF_RANGE",
    )
    env.factory.set_max_redeem_quantity(
        sp.nat(21), _sender=env.admin,
        _valid=False, _exception="MAX_REDEEM_QUANTITY_OUT_OF_RANGE",
    )
    env.factory.set_max_redeem_quantity(sp.nat(5), _sender=env.admin)
    scenario.verify(env.factory.data.max_redeem_quantity == sp.nat(5))
    scenario.verify(env.factory.get_max_redeem_quantity() == sp.nat(5))

    create_campaign_and_deposit(scenario, env, reward_supply=sp.nat(100))
    env.burn_token.mint(to_=env.user1.address, amount=sp.nat(10), _sender=env.admin)
    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user1.address, operator=env.factory.address, token_id=sp.nat(0),
        ))],
        _sender=env.user1,
    )
    env.factory.burn_batch(
        sp.record(campaign_id=sp.nat(0), burn_items=[sp.pair(sp.nat(0), sp.nat(10))]),
        _sender=env.user1,
    )
    env.factory.redeem(
        redeem_params(sp.nat(0), sp.nat(6)),
        _sender=env.user1,
        _valid=False,
        _exception="REDEEM_QUANTITY_TOO_LARGE",
    )
    env.factory.redeem(
        redeem_params(sp.nat(0), sp.nat(5)),
        _sender=env.user1,
    )
    scenario.verify(
        env.factory.get_redeem_credits(
            sp.record(campaign_id=sp.nat(0), address=env.user1.address)
        )
        == sp.nat(5)
    )


@sp.add_test()
def test_set_grace_period():
    """Test: platform_wallet can set grace_period in MIN..MAX seconds."""
    scenario = sp.test_scenario("test_set_grace_period")
    env = setup_test_env(scenario)

    scenario.h1("set_grace_period")
    scenario.verify(env.factory.data.grace_period == 259200)
    scenario.verify(env.factory.get_grace_period() == 259200)

    env.factory.set_grace_period(
        86400, _sender=env.creator,
        _valid=False, _exception="NOT_PLATFORM_WALLET",
    )
    env.factory.set_grace_period(
        86399, _sender=env.admin,
        _valid=False, _exception="GRACE_PERIOD_OUT_OF_RANGE",
    )
    env.factory.set_grace_period(
        1209601, _sender=env.admin,
        _valid=False, _exception="GRACE_PERIOD_OUT_OF_RANGE",
    )
    env.factory.set_grace_period(86400, _sender=env.admin)
    scenario.verify(env.factory.data.grace_period == 86400)
    scenario.verify(env.factory.get_grace_period() == 86400)
    env.factory.set_grace_period(1209600, _sender=env.admin)
    scenario.verify(env.factory.get_grace_period() == 1209600)


@sp.add_test()
def test_create_respects_max_create_burn_items():
    """Test: create_and_deposit rejects lists longer than configured create cap."""
    scenario = sp.test_scenario("test_create_respects_max_create_burn_items")
    env = setup_test_env(scenario)

    scenario.h1("create cap lowered to 2")
    env.factory.set_max_create_burn_items(sp.nat(2), _sender=env.admin)

    env.reward_token.mint(
        to_=env.creator.address, amount=sp.nat(10), _sender=env.admin
    )
    env.reward_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.creator.address,
            operator=env.factory.address,
            token_id=sp.nat(0),
        ))],
        _sender=env.creator,
    )

    env.factory.create_and_deposit(
        sp.record(
            name="Test Campaign",
            slug_base="test-campaign",
            burn_token_contract=env.burn_token.address,
            burn_items=[
                sp.pair(sp.nat(0), sp.nat(1)),
                sp.pair(sp.nat(1), sp.nat(1)),
                sp.pair(sp.nat(2), sp.nat(1)),
            ],
            credits_per_redeem=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            reward_deposit=sp.nat(10),
            start_time=None,
            end_time=None,
            total_max=sp.nat(0),
            per_address_max=sp.nat(0),
            redeem_fee=sp.mutez(0),
        ),
        _sender=env.creator,
        _valid=False,
        _exception="CREATE_BURN_ITEMS_TOO_MANY",
    )

    env.factory.create_and_deposit(
        sp.record(
            name="Test Campaign",
            slug_base="test-campaign",
            burn_token_contract=env.burn_token.address,
            burn_items=[
                sp.pair(sp.nat(0), sp.nat(1)),
                sp.pair(sp.nat(1), sp.nat(1)),
            ],
            credits_per_redeem=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            reward_deposit=sp.nat(10),
            start_time=None,
            end_time=None,
            total_max=sp.nat(0),
            per_address_max=sp.nat(0),
            redeem_fee=sp.mutez(0),
        ),
        _sender=env.creator,
    )
    scenario.verify(env.factory.data.campaigns.contains(sp.nat(0)))


@sp.add_test()
def test_burn_batch_respects_max_burn_batch_items():
    """Test: burn_batch rejects lists longer than configured batch cap."""
    scenario = sp.test_scenario("test_burn_batch_respects_max_burn_batch_items")
    env = setup_test_env(scenario)

    scenario.h1("burn_batch cap lowered to 1")
    create_campaign_and_deposit(
        scenario,
        env,
        reward_supply=sp.nat(10),
        burn_items=[
            sp.pair(sp.nat(0), sp.nat(1)),
            sp.pair(sp.nat(1), sp.nat(1)),
        ],
    )
    env.factory.set_max_burn_batch_items(sp.nat(1), _sender=env.admin)

    for tid in (0, 1):
        env.burn_token.mint(
            to_=env.user1.address, amount=sp.nat(1), _sender=env.admin
        )
        env.burn_token.update_operators(
            [sp.variant.add_operator(sp.record(
                owner=env.user1.address,
                operator=env.factory.address,
                token_id=sp.nat(tid),
            ))],
            _sender=env.user1,
        )

    env.factory.burn_batch(
        sp.record(
            campaign_id=sp.nat(0),
            burn_items=[
                sp.pair(sp.nat(0), sp.nat(1)),
                sp.pair(sp.nat(1), sp.nat(1)),
            ],
        ),
        _sender=env.user1,
        _valid=False,
        _exception="BURN_BATCH_ITEMS_TOO_MANY",
    )

    env.factory.burn_batch(
        sp.record(
            campaign_id=sp.nat(0),
            burn_items=[sp.pair(sp.nat(0), sp.nat(1))],
        ),
        _sender=env.user1,
    )
    credits = env.factory.get_redeem_credits(
        sp.record(campaign_id=sp.nat(0), address=env.user1.address)
    )
    scenario.verify(credits == sp.nat(1))


# ================================================================
# RA-2: duplicate token_id rows in burn_batch
# ================================================================

@sp.add_test()
def test_burn_batch_rejects_duplicate_token_id():
    """RA-2: burn_batch rejects duplicate token_id rows (no under-credit via split floors)."""
    scenario = sp.test_scenario("test_burn_batch_rejects_duplicate_token_id")
    env = setup_test_env(scenario)

    scenario.h1("RA-2: reject duplicate token_id in burn_batch")

    # burn_amount = 3 — split floors on (4)+(5) would under-credit vs aggregated (9)
    create_campaign_and_deposit(
        scenario,
        env,
        reward_supply=sp.nat(10),
        burn_items=[sp.pair(sp.nat(0), sp.nat(3))],
    )

    env.burn_token.mint(
        to_=env.user1.address, amount=sp.nat(9), _sender=env.admin
    )
    env.burn_token.update_operators(
        [sp.variant.add_operator(sp.record(
            owner=env.user1.address,
            operator=env.factory.address,
            token_id=sp.nat(0),
        ))],
        _sender=env.user1,
    )

    # Each row alone satisfies amount >= burn_amount; duplicate id must still fail
    env.factory.burn_batch(
        sp.record(
            campaign_id=sp.nat(0),
            burn_items=[
                sp.pair(sp.nat(0), sp.nat(4)),
                sp.pair(sp.nat(0), sp.nat(5)),
            ],
        ),
        _sender=env.user1,
        _valid=False,
        _exception="DUPLICATE_TOKEN_ID_IN_BATCH",
    )

    env.factory.burn_batch(
        sp.record(
            campaign_id=sp.nat(0),
            burn_items=[sp.pair(sp.nat(0), sp.nat(9))],
        ),
        _sender=env.user1,
    )
    credits = env.factory.get_redeem_credits(
        sp.record(campaign_id=sp.nat(0), address=env.user1.address)
    )
    scenario.verify(credits == sp.nat(3))
