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
PLATFORM_FEE = sp.mutez(0)

# Community wallet: receives unclaimed rewards after 3-day grace period
# Replace with your actual wallet address (configurable on-chain via set_community_wallet)
COMMUNITY_WALLET = sp.address("tz1KpgSb8Pe7AcD3NjWddibzmNS6RhS6w8AU")

# Redeem fee: when creator chooses 0, use this minimum (0.5 tez default)
REDEEM_FEE_MIN = sp.mutez(500_000)

# Split when creator defines fee > 0 (community / creator / platform)
REDEEM_COMMUNITY_PER_THOUSAND = 200
REDEEM_CREATOR_PER_THOUSAND = 750
REDEEM_PLATFORM_PER_THOUSAND = 50

# Split when creator chose 0 (community %; rest goes to platform)
REDEEM_PLATFORM_ONLY_COMMUNITY_PER_THOUSAND = 200
