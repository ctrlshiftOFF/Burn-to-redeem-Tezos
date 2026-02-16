"""
Burn-to-Redeem Factory Contract — SmartPy Implementation

This contract implements the Factory pattern for Burn-to-Redeem campaigns
on Tezos, as specified in docs/arquitetura/contrato-factory.md.

Key design decisions:
- The creator deposits reward tokens INTO the factory to activate a campaign.
- Users send tokens to burn TO the factory; the factory forwards them to the
  burn address and grants redeem credits.
- Redeem is 100% on-chain: user calls redeem(campaign_id), factory transfers
  the reward token from its custody.

References:
- Tezos Docs: https://gitlab.com/tezos/docs/-/tree/main/docs
- FA2 (TZIP-12): https://docs.tezos.com/architecture/tokens/FA2
- Factory Spec: docs/arquitetura/contrato-factory.md
"""

import smartpy as sp


@sp.module
def factory_module():

    # ================================================================
    # FA2 Types (TZIP-12 transfer interface)
    # ================================================================

    t_transfer_tx: type = sp.record(
        to_=sp.address,
        token_id=sp.nat,
        amount=sp.nat,
    )

    t_transfer_param: type = sp.record(
        from_=sp.address,
        txs=sp.list[t_transfer_tx],
    )

    t_transfer_params: type = sp.list[t_transfer_param]

    # ================================================================
    # Campaign Types
    # ================================================================

    # Composite key for flattened big_maps (avoids nested big_map, forbidden by protocol)
    t_campaign_address_key: type = sp.record(
        campaign_id=sp.nat,
        address=sp.address,
    )

    t_campaign: type = sp.record(
        creator=sp.address,
        burn_token_contract=sp.address,
        burn_token_ids=sp.list[sp.nat],
        burn_amount=sp.nat,
        reward_token_contract=sp.address,
        reward_token_id=sp.nat,
        reward_amount=sp.nat,
        reward_balance=sp.nat,
        start_time=sp.option[sp.timestamp],
        end_time=sp.option[sp.timestamp],
        total_max=sp.nat,
        per_address_max=sp.nat,
        total_redeems=sp.nat,
    )

    t_create_campaign_params: type = sp.record(
        burn_token_contract=sp.address,
        burn_token_ids=sp.list[sp.nat],
        burn_amount=sp.nat,
        reward_token_contract=sp.address,
        reward_token_id=sp.nat,
        reward_amount=sp.nat,
        start_time=sp.option[sp.timestamp],
        end_time=sp.option[sp.timestamp],
        total_max=sp.nat,
        per_address_max=sp.nat,
    )

    t_pending_campaign: type = sp.record(
        creator=sp.address,
        params=t_create_campaign_params,
    )

    t_burn_deposit_params: type = sp.record(
        campaign_id=sp.nat,
        token_id=sp.nat,
    )

    # ================================================================
    # Factory Contract
    # ================================================================

    class BurnToRedeemFactory(sp.Contract):
        """
        Factory contract for Burn-to-Redeem campaigns.

        Storage:
        - campaigns: big_map(nat, campaign)
        - next_campaign_id: nat
        - pending_campaigns: big_map(address, pending_campaign)
        - redeem_credits: big_map((campaign_id, address), nat)  # flattened, no nested big_map
        - redeems: big_map((campaign_id, address), nat)
        - platform_fee: mutez
        - platform_wallet: address
        """

        def __init__(self, platform_wallet, platform_fee):
            self.data.campaigns = sp.cast(
                sp.big_map(), sp.big_map[sp.nat, t_campaign]
            )
            self.data.next_campaign_id = sp.nat(0)
            self.data.pending_campaigns = sp.cast(
                sp.big_map(), sp.big_map[sp.address, t_pending_campaign]
            )
            self.data.redeem_credits = sp.cast(
                sp.big_map(), sp.big_map[t_campaign_address_key, sp.nat]
            )
            self.data.redeems = sp.cast(
                sp.big_map(), sp.big_map[t_campaign_address_key, sp.nat]
            )
            self.data.platform_wallet = platform_wallet
            self.data.platform_fee = platform_fee

        # ----------------------------------------------------------------
        # Private: FA2 transfer helper
        # ----------------------------------------------------------------

        @sp.private(with_storage="read-only", with_operations=True)
        def _fa2_transfer(self, contract_address, from_, to_, token_id, amount):
            """Build and emit a single FA2 transfer operation."""
            transfer_arg = [
                sp.record(
                    from_=from_,
                    txs=[
                        sp.record(
                            to_=to_,
                            token_id=token_id,
                            amount=amount,
                        )
                    ],
                )
            ]
            sp.cast(transfer_arg, t_transfer_params)
            fa2_contract = sp.contract(
                t_transfer_params, contract_address, entrypoint="transfer"
            ).unwrap_some(error="INVALID_FA2_CONTRACT")
            sp.transfer(transfer_arg, sp.mutez(0), fa2_contract)

        # ----------------------------------------------------------------
        # Entrypoint: create_campaign
        # ----------------------------------------------------------------

        @sp.entrypoint
        def create_campaign(self, params):
            """
            Step 1 of campaign creation. The creator registers campaign
            parameters. The campaign is NOT active yet — it becomes active
            only when the reward tokens are deposited (see deposit_reward).
            """
            sp.cast(params, t_create_campaign_params)

            assert params.burn_amount > 0, "BURN_AMOUNT_ZERO"
            assert params.reward_amount > 0, "REWARD_AMOUNT_ZERO"
            assert sp.amount >= self.data.platform_fee, "INSUFFICIENT_FEE"

            match params.start_time:
                case Some(start):
                    match params.end_time:
                        case Some(end):
                            assert start < end, "INVALID_TIME_WINDOW"
                        case None:
                            pass
                case None:
                    pass

            if self.data.platform_fee > sp.mutez(0):
                sp.send(self.data.platform_wallet, self.data.platform_fee)

            self.data.pending_campaigns[sp.sender] = sp.record(
                creator=sp.sender,
                params=params,
            )

        # ----------------------------------------------------------------
        # Entrypoint: deposit_reward
        # ----------------------------------------------------------------

        @sp.entrypoint
        def deposit_reward(self, reward_amount):
            """
            Step 2 of campaign creation. Called AFTER the creator has:
            1. Called create_campaign(params)
            2. Approved the factory as operator for the reward token

            The factory pulls the reward tokens from the creator and
            activates the campaign.
            """
            sp.cast(reward_amount, sp.nat)
            assert reward_amount > 0, "ZERO_DEPOSIT"

            pending = self.data.pending_campaigns.get(
                sp.sender, error="NO_PENDING_CAMPAIGN"
            )
            params = pending.params

            campaign_id = self.data.next_campaign_id
            self.data.campaigns[campaign_id] = sp.record(
                creator=sp.sender,
                burn_token_contract=params.burn_token_contract,
                burn_token_ids=params.burn_token_ids,
                burn_amount=params.burn_amount,
                reward_token_contract=params.reward_token_contract,
                reward_token_id=params.reward_token_id,
                reward_amount=params.reward_amount,
                reward_balance=reward_amount,
                start_time=params.start_time,
                end_time=params.end_time,
                total_max=params.total_max,
                per_address_max=params.per_address_max,
                total_redeems=sp.nat(0),
            )

            self.data.next_campaign_id = campaign_id + sp.nat(1)
            del self.data.pending_campaigns[sp.sender]

            # Pull the reward tokens from the creator into factory custody
            self._fa2_transfer(
                sp.record(
                    contract_address=params.reward_token_contract,
                    from_=sp.sender,
                    to_=sp.self_address,
                    token_id=params.reward_token_id,
                    amount=reward_amount,
                )
            )

        # ----------------------------------------------------------------
        # Entrypoint: burn (user sends token to burn)
        # ----------------------------------------------------------------

        @sp.entrypoint
        def burn(self, params):
            """
            The user calls this to burn a token for a specific campaign.
            The user must have approved the factory as operator beforehand.

            The factory:
            1. Validates the campaign and token
            2. Grants a redeem credit (effects first)
            3. Pulls the token from the user
            4. Forwards it to the burn address

            Follows checks-effects-interactions pattern (§9.1).
            """
            sp.cast(params, t_burn_deposit_params)
            campaign_id = params.campaign_id
            token_id = params.token_id

            campaign = self.data.campaigns.get(
                campaign_id, error="CAMPAIGN_NOT_FOUND"
            )

            # Validate time window
            match campaign.start_time:
                case Some(start):
                    assert sp.now >= start, "CAMPAIGN_NOT_STARTED"
                case None:
                    pass

            match campaign.end_time:
                case Some(end):
                    assert sp.now < end, "CAMPAIGN_ENDED"
                case None:
                    pass

            # Validate token_id is accepted (empty list = all accepted)
            burn_ids = campaign.burn_token_ids
            is_empty = sp.len(burn_ids) == 0
            if not is_empty:
                found = False
                for bid in burn_ids:
                    if bid == token_id:
                        found = True
                assert found, "TOKEN_ID_NOT_ACCEPTED"

            # Reject if no reward available (§9.2)
            assert (
                campaign.reward_balance >= campaign.reward_amount
            ), "NO_REWARD_AVAILABLE"

            # Reject self-burn (§9.5)
            assert sp.sender != sp.self_address, "SELF_BURN_FORBIDDEN"

            # --- Effects (before interactions) ---
            key = sp.record(campaign_id=campaign_id, address=sp.sender)
            current_credits = self.data.redeem_credits.get(
                key, default=sp.nat(0)
            )
            self.data.redeem_credits[key] = current_credits + sp.nat(1)

            # --- Interactions ---
            # Pull token from user to factory
            self._fa2_transfer(
                sp.record(
                    contract_address=campaign.burn_token_contract,
                    from_=sp.sender,
                    to_=sp.self_address,
                    token_id=token_id,
                    amount=campaign.burn_amount,
                )
            )

            # Forward token to burn address
            self._fa2_transfer(
                sp.record(
                    contract_address=campaign.burn_token_contract,
                    from_=sp.self_address,
                    to_=sp.address("tz1burnburnburnburnburnburnburjAYjjX"),
                    token_id=token_id,
                    amount=campaign.burn_amount,
                )
            )

        # ----------------------------------------------------------------
        # Entrypoint: redeem
        # ----------------------------------------------------------------

        @sp.entrypoint
        def redeem(self, campaign_id):
            """
            The user calls this to redeem their reward after burning.

            Checks (§3 eligibility rules):
            1. Campaign exists and is active
            2. total_redeems < total_max (if set)
            3. redeems(campaign_id, sender) < per_address_max (if set)
            4. redeem_credits(campaign_id, sender) >= 1
            5. reward_balance >= reward_amount

            Follows checks-effects-interactions pattern (§9.1).
            """
            sp.cast(campaign_id, sp.nat)

            campaign = self.data.campaigns.get(
                campaign_id, error="CAMPAIGN_NOT_FOUND"
            )

            match campaign.start_time:
                case Some(start):
                    assert sp.now >= start, "CAMPAIGN_NOT_STARTED"
                case None:
                    pass

            match campaign.end_time:
                case Some(end):
                    assert sp.now < end, "CAMPAIGN_ENDED"
                case None:
                    pass

            if campaign.total_max > 0:
                assert (
                    campaign.total_redeems < campaign.total_max
                ), "TOTAL_MAX_REACHED"

            key = sp.record(campaign_id=campaign_id, address=sp.sender)
            user_redeems = self.data.redeems.get(key, default=sp.nat(0))
            if campaign.per_address_max > 0:
                assert (
                    user_redeems < campaign.per_address_max
                ), "PER_ADDRESS_MAX_REACHED"

            credits = self.data.redeem_credits.get(key, default=sp.nat(0))
            assert credits >= sp.nat(1), "NO_REDEEM_CREDIT"

            assert (
                campaign.reward_balance >= campaign.reward_amount
            ), "REWARD_EXHAUSTED"

            # --- Effects (before interactions) ---
            self.data.redeem_credits[key] = sp.as_nat(credits - sp.nat(1))
            campaign.reward_balance = sp.as_nat(
                campaign.reward_balance - campaign.reward_amount
            )
            campaign.total_redeems += sp.nat(1)
            self.data.redeems[key] = user_redeems + sp.nat(1)
            self.data.campaigns[campaign_id] = campaign

            # --- Interactions ---
            self._fa2_transfer(
                sp.record(
                    contract_address=campaign.reward_token_contract,
                    from_=sp.self_address,
                    to_=sp.sender,
                    token_id=campaign.reward_token_id,
                    amount=campaign.reward_amount,
                )
            )

        # ----------------------------------------------------------------
        # Views (§7)
        # ----------------------------------------------------------------

        @sp.onchain_view
        def get_campaign(self, campaign_id):
            """Returns the full campaign data for a given campaign_id."""
            sp.cast(campaign_id, sp.nat)
            return self.data.campaigns.get(
                campaign_id, error="CAMPAIGN_NOT_FOUND"
            )

        @sp.onchain_view
        def get_redeem_credits(self, params):
            """
            Returns the number of pending redeem credits for an address
            in a given campaign.
            """
            sp.cast(
                params,
                sp.record(campaign_id=sp.nat, address=sp.address),
            )
            key = sp.record(
                campaign_id=params.campaign_id,
                address=params.address,
            )
            return self.data.redeem_credits.get(key, default=sp.nat(0))

        @sp.onchain_view
        def get_next_campaign_id(self):
            """Returns the next campaign_id that will be assigned."""
            return self.data.next_campaign_id
