"""
Deploy configuration for Burn-to-Redeem Factory.

Replace addresses and fee before mainnet. For testnet (Shadownet),
platform_fee can be 0 and addresses can be your test wallet.
"""

import smartpy as sp

# Platform wallet: receives the creation fee
# Replace with your actual wallet address before mainnet deploy
PLATFORM_WALLET = sp.address("tz1KpgSb8Pe7AcD3NjWddibzmNS6RhS6w8AU")

# Platform fee: cost to create a campaign (0 for testnet/MVP)
PLATFORM_FEE = sp.mutez(500_000)

# Community wallet: receives unclaimed rewards after grace period / community fee share
# Replace with your actual wallet address (configurable on-chain via set_community_wallet)
COMMUNITY_WALLET = sp.address("tz1QzK1JPjRFb1conHLuXBKaotcuGdA1f9kq")

# Redeem fee: when creator chooses 0, use this minimum (0.5 tez default)
REDEEM_FEE_DEFAULT = sp.mutez(500_000)

# Split when creator defines a custom fee > 0 (community / creator / platform)
REDEEM_SPLIT_COMMUNITY_PER_THOUSAND = 200
REDEEM_SPLIT_CREATOR_PER_THOUSAND = 750
REDEEM_SPLIT_PLATFORM_PER_THOUSAND = 50

# Platform surcharge (per thousand of creator fee) when creator fee > 0.
# Applied once per redeem transaction (not multiplied by quantity).
REDEEM_PLATFORM_SURCHARGE_PER_THOUSAND = 200

# Community share (per thousand) of the minimum fee when creator chose 0 (rest = platform)
REDEEM_MIN_FEE_COMMUNITY_PER_THOUSAND = 200

# Initial storage values (admin can change on-chain after originate; must respect
# contract bounds: grace 1–14 days; burn/redeem caps 1..HARD_CAP 20).
INITIAL_GRACE_PERIOD_SECONDS = 259200  # 3 days
INITIAL_MAX_CREATE_BURN_ITEMS = 20
INITIAL_MAX_BURN_BATCH_ITEMS = 20
INITIAL_MAX_REDEEM_QUANTITY = 20
