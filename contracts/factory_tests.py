"""
Burn-to-Redeem Factory Contract — Test Suite

Comprehensive tests for the Factory contract covering:
1. Campaign creation flow (create_campaign + deposit_reward)
2. Burn flow (user burns token via factory)
3. Redeem flow (user redeems reward)
4. Full end-to-end flow
5. Edge cases and error conditions
6. Time window validation
7. Limits (total_max, per_address_max)
8. Security (unauthorized access, self-burn, etc.)

Run with: python contracts/factory_tests.py
Output in: contracts/tests/ (each scenario in a subdirectory)
"""

import os
import smartpy as sp
from types import SimpleNamespace

# All test results go under contracts/tests/
if "SMARTPY_OUTPUT_DIR" not in os.environ:
    os.environ["SMARTPY_OUTPUT_DIR"] = os.path.join(
        os.path.dirname(os.path.abspath(__file__)), "tests"
    )

# Import modules
from fa2_test_token import fa2_test
from factory import factory_module


# ================================================================
# Helper: set up a full test environment
# ================================================================

def setup_test_env(scenario, platform_fee=sp.mutez(0)):
    """
    Creates a test environment with:
    - admin, creator, user1, user2 accounts
    - burn_token: FA2 contract for tokens to burn
    - reward_token: FA2 contract for reward tokens
    - factory: BurnToRedeemFactory
    - Mints tokens and sets up operators
    """
    admin = sp.test_account("admin")
    creator = sp.test_account("creator")
    user1 = sp.test_account("user1")
    user2 = sp.test_account("user2")

    # Deploy FA2 token contracts
    burn_token = fa2_test.FA2TestToken(admin.address)
    scenario += burn_token

    reward_token = fa2_test.FA2TestToken(admin.address)
    scenario += reward_token

    # Deploy factory
    factory = factory_module.BurnToRedeemFactory(
        platform_wallet=admin.address,
        platform_fee=platform_fee,
    )
    scenario += factory

    return SimpleNamespace(
        admin=admin,
        creator=creator,
        user1=user1,
        user2=user2,
        burn_token=burn_token,
        reward_token=reward_token,
        factory=factory,
    )


def create_campaign_and_deposit(
    scenario, env, reward_supply=sp.nat(10), burn_amount=sp.nat(1),
    reward_amount=sp.nat(1), total_max=sp.nat(0), per_address_max=sp.nat(0),
    start_time=None, end_time=None, platform_fee=sp.mutez(0),
    reward_token_id=sp.nat(0),
):
    """
    Helper: creates a campaign and deposits reward tokens.
    The caller should pass the correct reward_token_id.
    """
    # Mint reward tokens to creator
    env.reward_token.mint(
        to_=env.creator.address,
        amount=reward_supply,
        _sender=env.admin,
    )

    # Creator approves factory as operator for reward token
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

    # Step 1: create_campaign
    env.factory.create_campaign(
        sp.record(
            burn_token_contract=env.burn_token.address,
            burn_token_ids=[],
            burn_amount=burn_amount,
            reward_token_contract=env.reward_token.address,
            reward_token_id=reward_token_id,
            reward_amount=reward_amount,
            start_time=start_time,
            end_time=end_time,
            total_max=total_max,
            per_address_max=per_address_max,
        ),
        _sender=env.creator,
        _amount=platform_fee,
    )

    # Step 2: deposit_reward
    env.factory.deposit_reward(
        reward_supply,
        _sender=env.creator,
    )

    return reward_token_id


# ================================================================
# Test 1: Campaign Creation
# ================================================================

@sp.add_test()
def test_create_campaign():
    """Test: Campaign creation and deposit flow."""
    scenario = sp.test_scenario("test_create_campaign")
    env = setup_test_env(scenario)

    scenario.h1("Campaign creation flow")

    # Mint 10 reward tokens to creator (token_id = 0)
    env.reward_token.mint(
        to_=env.creator.address, amount=sp.nat(10), _sender=env.admin
    )

    # Creator approves factory as operator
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

    # Step 1: create_campaign
    env.factory.create_campaign(
        sp.record(
            burn_token_contract=env.burn_token.address,
            burn_token_ids=[],
            burn_amount=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            start_time=None,
            end_time=None,
            total_max=sp.nat(0),
            per_address_max=sp.nat(0),
        ),
        _sender=env.creator,
    )

    # Verify pending campaign exists
    scenario.verify(env.factory.data.pending_campaigns.contains(env.creator.address))

    # Step 2: deposit_reward (activates campaign)
    env.factory.deposit_reward(sp.nat(10), _sender=env.creator)

    # Verify campaign created
    scenario.verify(env.factory.data.next_campaign_id == sp.nat(1))
    scenario.verify(env.factory.data.campaigns.contains(sp.nat(0)))

    # Verify pending removed
    scenario.verify(
        ~env.factory.data.pending_campaigns.contains(env.creator.address)
    )

    # Verify reward tokens transferred to factory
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
def test_create_campaign_with_fee():
    """Test: Campaign creation requires platform fee."""
    scenario = sp.test_scenario("test_create_campaign_with_fee")
    env = setup_test_env(scenario, platform_fee=sp.tez(5))

    scenario.h1("Campaign creation with platform fee")

    # Fails without fee
    env.factory.create_campaign(
        sp.record(
            burn_token_contract=env.burn_token.address,
            burn_token_ids=[],
            burn_amount=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            start_time=None,
            end_time=None,
            total_max=sp.nat(0),
            per_address_max=sp.nat(0),
        ),
        _sender=env.creator,
        _amount=sp.mutez(0),
        _valid=False,
        _exception="INSUFFICIENT_FEE",
    )

    # Succeeds with fee
    env.factory.create_campaign(
        sp.record(
            burn_token_contract=env.burn_token.address,
            burn_token_ids=[],
            burn_amount=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            start_time=None,
            end_time=None,
            total_max=sp.nat(0),
            per_address_max=sp.nat(0),
        ),
        _sender=env.creator,
        _amount=sp.tez(5),
    )

    scenario.verify(env.factory.data.pending_campaigns.contains(env.creator.address))


# ================================================================
# Test 3: Campaign Creation Validations
# ================================================================

@sp.add_test()
def test_create_campaign_validations():
    """Test: Campaign creation validation checks."""
    scenario = sp.test_scenario("test_create_campaign_validations")
    env = setup_test_env(scenario)

    scenario.h1("Campaign creation validations")

    # burn_amount = 0 fails
    env.factory.create_campaign(
        sp.record(
            burn_token_contract=env.burn_token.address,
            burn_token_ids=[],
            burn_amount=sp.nat(0),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            start_time=None,
            end_time=None,
            total_max=sp.nat(0),
            per_address_max=sp.nat(0),
        ),
        _sender=env.creator,
        _valid=False,
        _exception="BURN_AMOUNT_ZERO",
    )

    # reward_amount = 0 fails
    env.factory.create_campaign(
        sp.record(
            burn_token_contract=env.burn_token.address,
            burn_token_ids=[],
            burn_amount=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(0),
            start_time=None,
            end_time=None,
            total_max=sp.nat(0),
            per_address_max=sp.nat(0),
        ),
        _sender=env.creator,
        _valid=False,
        _exception="REWARD_AMOUNT_ZERO",
    )

    # Invalid time window (start > end)
    env.factory.create_campaign(
        sp.record(
            burn_token_contract=env.burn_token.address,
            burn_token_ids=[],
            burn_amount=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            start_time=sp.Some(sp.timestamp(200)),
            end_time=sp.Some(sp.timestamp(100)),
            total_max=sp.nat(0),
            per_address_max=sp.nat(0),
        ),
        _sender=env.creator,
        _valid=False,
        _exception="INVALID_TIME_WINDOW",
    )


# ================================================================
# Test 4: Full Burn Flow
# ================================================================

@sp.add_test()
def test_burn_flow():
    """Test: User burns a token through the factory."""
    scenario = sp.test_scenario("test_burn_flow")
    env = setup_test_env(scenario)

    scenario.h1("Burn flow")

    # Create campaign
    reward_token_id = create_campaign_and_deposit(scenario, env)

    # Mint a burn token to user1 (token_id = 0)
    env.burn_token.mint(
        to_=env.user1.address, amount=sp.nat(1), _sender=env.admin
    )
    burn_token_id = sp.nat(0)

    # User1 approves factory as operator for burn token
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

    # User1 burns token
    env.factory.burn(
        sp.record(campaign_id=sp.nat(0), token_id=burn_token_id),
        _sender=env.user1,
    )

    # Verify: user1 has 1 redeem credit
    scenario.verify(
        env.factory.get_redeem_credits(
            sp.record(campaign_id=sp.nat(0), address=env.user1.address)
        )
        == sp.nat(1)
    )

    # Verify: burn token transferred to burn address
    burn_address = sp.address("tz1burnburnburnburnburnburnburjAYjjX")
    scenario.verify(
        env.burn_token.data.ledger[(burn_address, burn_token_id)]
        == sp.nat(1)
    )

    # Verify: user1 no longer has the burn token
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

    # Create campaign with 10 rewards
    reward_token_id = create_campaign_and_deposit(scenario, env)

    # Mint and burn a token for user1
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
    env.factory.burn(
        sp.record(campaign_id=sp.nat(0), token_id=burn_token_id),
        _sender=env.user1,
    )

    # User1 redeems
    env.factory.redeem(sp.nat(0), _sender=env.user1)

    # Verify: user1 received reward token
    scenario.verify(
        env.reward_token.data.ledger[(env.user1.address, reward_token_id)]
        == sp.nat(1)
    )

    # Verify: reward_balance decreased
    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.reward_balance == sp.nat(9))
    scenario.verify(campaign.total_redeems == sp.nat(1))

    # Verify: credit consumed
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

    # --- Create campaign ---
    reward_token_id = create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(5)
    )

    # --- User1 burns and redeems ---
    env.burn_token.mint(
        to_=env.user1.address, amount=sp.nat(1), _sender=env.admin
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
    env.factory.burn(
        sp.record(campaign_id=sp.nat(0), token_id=sp.nat(0)),
        _sender=env.user1,
    )
    env.factory.redeem(sp.nat(0), _sender=env.user1)

    # --- User2 burns and redeems ---
    env.burn_token.mint(
        to_=env.user2.address, amount=sp.nat(1), _sender=env.admin
    )
    env.burn_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=env.user2.address,
                    operator=env.factory.address,
                    token_id=sp.nat(1),
                )
            )
        ],
        _sender=env.user2,
    )
    env.factory.burn(
        sp.record(campaign_id=sp.nat(0), token_id=sp.nat(1)),
        _sender=env.user2,
    )
    env.factory.redeem(sp.nat(0), _sender=env.user2)

    # Verify final state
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
    scenario.verify(campaign.total_redeems == sp.nat(2))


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

    # User1 tries to redeem without burning
    env.factory.redeem(
        sp.nat(0),
        _sender=env.user1,
        _valid=False,
        _exception="NO_REDEEM_CREDIT",
    )


# ================================================================
# Test 8: Redeem Exhausted Rewards
# ================================================================

@sp.add_test()
def test_redeem_exhausted_rewards():
    """Test: Redeem fails when reward balance is 0."""
    scenario = sp.test_scenario("test_redeem_exhausted")
    env = setup_test_env(scenario)

    scenario.h1("Redeem with exhausted rewards")

    # Create campaign with only 1 reward
    reward_token_id = create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(1)
    )

    # User1 burns and redeems (uses the last reward)
    env.burn_token.mint(
        to_=env.user1.address, amount=sp.nat(1), _sender=env.admin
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
    env.factory.burn(
        sp.record(campaign_id=sp.nat(0), token_id=sp.nat(0)),
        _sender=env.user1,
    )
    env.factory.redeem(sp.nat(0), _sender=env.user1)

    # User2 burns — should fail because no reward available
    env.burn_token.mint(
        to_=env.user2.address, amount=sp.nat(1), _sender=env.admin
    )
    env.burn_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=env.user2.address,
                    operator=env.factory.address,
                    token_id=sp.nat(1),
                )
            )
        ],
        _sender=env.user2,
    )
    env.factory.burn(
        sp.record(campaign_id=sp.nat(0), token_id=sp.nat(1)),
        _sender=env.user2,
        _valid=False,
        _exception="NO_REWARD_AVAILABLE",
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

    # Campaign with total_max=1 but 10 rewards
    reward_token_id = create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(10), total_max=sp.nat(1)
    )

    # User1 burns and redeems
    env.burn_token.mint(
        to_=env.user1.address, amount=sp.nat(1), _sender=env.admin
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
    env.factory.burn(
        sp.record(campaign_id=sp.nat(0), token_id=sp.nat(0)),
        _sender=env.user1,
    )
    env.factory.redeem(sp.nat(0), _sender=env.user1)

    # User2 burns and tries to redeem — total_max reached
    env.burn_token.mint(
        to_=env.user2.address, amount=sp.nat(1), _sender=env.admin
    )
    env.burn_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=env.user2.address,
                    operator=env.factory.address,
                    token_id=sp.nat(1),
                )
            )
        ],
        _sender=env.user2,
    )
    env.factory.burn(
        sp.record(campaign_id=sp.nat(0), token_id=sp.nat(1)),
        _sender=env.user2,
    )
    env.factory.redeem(
        sp.nat(0),
        _sender=env.user2,
        _valid=False,
        _exception="TOTAL_MAX_REACHED",
    )


# ================================================================
# Test 10: Per Address Max Limit
# ================================================================

@sp.add_test()
def test_per_address_max_limit():
    """Test: per_address_max limits redeems per user."""
    scenario = sp.test_scenario("test_per_address_max_limit")
    env = setup_test_env(scenario)

    scenario.h1("Per address max limit")

    # Campaign with per_address_max=1
    reward_token_id = create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(10), per_address_max=sp.nat(1)
    )

    # User1 burns and redeems (first time — ok)
    env.burn_token.mint(
        to_=env.user1.address, amount=sp.nat(1), _sender=env.admin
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
    env.factory.burn(
        sp.record(campaign_id=sp.nat(0), token_id=sp.nat(0)),
        _sender=env.user1,
    )
    env.factory.redeem(sp.nat(0), _sender=env.user1)

    # User1 burns again and tries second redeem — per_address_max reached
    env.burn_token.mint(
        to_=env.user1.address, amount=sp.nat(1), _sender=env.admin
    )
    env.burn_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=env.user1.address,
                    operator=env.factory.address,
                    token_id=sp.nat(1),
                )
            )
        ],
        _sender=env.user1,
    )
    env.factory.burn(
        sp.record(campaign_id=sp.nat(0), token_id=sp.nat(1)),
        _sender=env.user1,
    )
    env.factory.redeem(
        sp.nat(0),
        _sender=env.user1,
        _valid=False,
        _exception="PER_ADDRESS_MAX_REACHED",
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

    # Create campaign with start_time=100, end_time=200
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
    env.factory.create_campaign(
        sp.record(
            burn_token_contract=env.burn_token.address,
            burn_token_ids=[],
            burn_amount=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            start_time=sp.Some(sp.timestamp(100)),
            end_time=sp.Some(sp.timestamp(200)),
            total_max=sp.nat(0),
            per_address_max=sp.nat(0),
        ),
        _sender=env.creator,
    )
    env.factory.deposit_reward(sp.nat(10), _sender=env.creator)

    # Mint burn token for user1
    env.burn_token.mint(
        to_=env.user1.address, amount=sp.nat(1), _sender=env.admin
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

    # Burn BEFORE start_time fails
    env.factory.burn(
        sp.record(campaign_id=sp.nat(0), token_id=sp.nat(0)),
        _sender=env.user1,
        _now=sp.timestamp(50),
        _valid=False,
        _exception="CAMPAIGN_NOT_STARTED",
    )

    # Burn AFTER end_time fails
    env.factory.burn(
        sp.record(campaign_id=sp.nat(0), token_id=sp.nat(0)),
        _sender=env.user1,
        _now=sp.timestamp(250),
        _valid=False,
        _exception="CAMPAIGN_ENDED",
    )

    # Burn WITHIN time window succeeds
    env.factory.burn(
        sp.record(campaign_id=sp.nat(0), token_id=sp.nat(0)),
        _sender=env.user1,
        _now=sp.timestamp(150),
    )

    # Redeem WITHIN time window succeeds
    env.factory.redeem(sp.nat(0), _sender=env.user1, _now=sp.timestamp(150))

    # Verify success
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
    """Test: Campaign with specific burn_token_ids rejects others."""
    scenario = sp.test_scenario("test_specific_token_ids")
    env = setup_test_env(scenario)

    scenario.h1("Specific token IDs")

    # Create campaign accepting only token_id 0 and 1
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
    env.factory.create_campaign(
        sp.record(
            burn_token_contract=env.burn_token.address,
            burn_token_ids=[sp.nat(0), sp.nat(1)],
            burn_amount=sp.nat(1),
            reward_token_contract=env.reward_token.address,
            reward_token_id=sp.nat(0),
            reward_amount=sp.nat(1),
            start_time=None,
            end_time=None,
            total_max=sp.nat(0),
            per_address_max=sp.nat(0),
        ),
        _sender=env.creator,
    )
    env.factory.deposit_reward(sp.nat(10), _sender=env.creator)

    # Mint token_id=2 to user1 (not accepted)
    env.burn_token.mint(
        to_=env.user1.address, amount=sp.nat(1), _sender=env.admin
    )
    env.burn_token.mint(
        to_=env.user1.address, amount=sp.nat(1), _sender=env.admin
    )
    env.burn_token.mint(
        to_=env.user1.address, amount=sp.nat(1), _sender=env.admin
    )

    env.burn_token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=env.user1.address,
                    operator=env.factory.address,
                    token_id=sp.nat(2),
                )
            )
        ],
        _sender=env.user1,
    )

    # Burn token_id=2 fails (not in accepted list)
    env.factory.burn(
        sp.record(campaign_id=sp.nat(0), token_id=sp.nat(2)),
        _sender=env.user1,
        _valid=False,
        _exception="TOKEN_ID_NOT_ACCEPTED",
    )

    # Burn token_id=0 succeeds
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
    env.factory.burn(
        sp.record(campaign_id=sp.nat(0), token_id=sp.nat(0)),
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

    # Burn on nonexistent campaign
    env.factory.burn(
        sp.record(campaign_id=sp.nat(99), token_id=sp.nat(0)),
        _sender=env.user1,
        _valid=False,
        _exception="CAMPAIGN_NOT_FOUND",
    )

    # Redeem on nonexistent campaign
    env.factory.redeem(
        sp.nat(99),
        _sender=env.user1,
        _valid=False,
        _exception="CAMPAIGN_NOT_FOUND",
    )


# ================================================================
# Test 14: Deposit Without Pending Campaign Fails
# ================================================================

@sp.add_test()
def test_deposit_without_pending():
    """Test: deposit_reward fails without prior create_campaign."""
    scenario = sp.test_scenario("test_deposit_without_pending")
    env = setup_test_env(scenario)

    scenario.h1("Deposit without pending campaign")

    env.factory.deposit_reward(
        sp.nat(10),
        _sender=env.creator,
        _valid=False,
        _exception="NO_PENDING_CAMPAIGN",
    )


# ================================================================
# Test 15: Views
# ================================================================

@sp.add_test()
def test_views():
    """Test: On-chain views return correct data."""
    scenario = sp.test_scenario("test_views")
    env = setup_test_env(scenario)

    scenario.h1("Views")

    # get_next_campaign_id
    scenario.verify(env.factory.get_next_campaign_id() == sp.nat(0))

    # Create a campaign
    create_campaign_and_deposit(scenario, env, reward_supply=sp.nat(5))

    # get_next_campaign_id after creation
    scenario.verify(env.factory.get_next_campaign_id() == sp.nat(1))

    # get_campaign
    campaign = env.factory.get_campaign(sp.nat(0))
    scenario.verify(campaign.creator == env.creator.address)
    scenario.verify(campaign.reward_balance == sp.nat(5))
    scenario.verify(campaign.burn_amount == sp.nat(1))

    # get_redeem_credits (no credits yet)
    scenario.verify(
        env.factory.get_redeem_credits(
            sp.record(campaign_id=sp.nat(0), address=env.user1.address)
        )
        == sp.nat(0)
    )

    # get_campaign for nonexistent fails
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

    # Campaign 0
    create_campaign_and_deposit(scenario, env, reward_supply=sp.nat(5))

    # Campaign 1 (different reward token, token_id=1 from second mint)
    reward_token_id_1 = sp.nat(1)
    create_campaign_and_deposit(
        scenario, env, reward_supply=sp.nat(3),
        reward_token_id=reward_token_id_1,
    )

    # Verify both campaigns exist
    scenario.verify(env.factory.data.next_campaign_id == sp.nat(2))
    scenario.verify(env.factory.data.campaigns.contains(sp.nat(0)))
    scenario.verify(env.factory.data.campaigns.contains(sp.nat(1)))

    campaign0 = env.factory.get_campaign(sp.nat(0))
    campaign1 = env.factory.get_campaign(sp.nat(1))
    scenario.verify(campaign0.reward_balance == sp.nat(5))
    scenario.verify(campaign1.reward_balance == sp.nat(3))
