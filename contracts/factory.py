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

Encerramento de campanhas:
- Tempo acaba naturalmente: inicia o GRACE_PERIOD (3 dias). O criador pode
  chamar withdraw e escolher destino (si, community, queimar). Se nao agir,
  qualquer pessoa pode chamar claim_expired e os tokens vao para community_wallet.
- Criador encerra a campanha: chama withdraw com um dos 3 modos.
- Tokens de reward acabam: campanha encerra automaticamente no ultimo redeem.

References:
- Tezos Docs: https://gitlab.com/tezos/docs/-/tree/main/docs
- FA2 (TZIP-12): https://docs.tezos.com/architecture/tokens/FA2
- Factory Spec: docs/arquitetura/contrato-factory.md
"""

import smartpy as sp

BURN_ADDRESS = "tz1burnburnburnburnburnburnburjAYjjX"
GRACE_PERIOD = 259200  # 3 days in seconds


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
        ended_at=sp.option[sp.timestamp],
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

    t_withdraw_params: type = sp.record(
        campaign_id=sp.nat,
        mode=sp.nat,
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
        - redeem_credits: big_map((campaign_id, address), nat)
        - redeems: big_map((campaign_id, address), nat)
        - platform_fee: mutez
        - platform_wallet: address
        - community_wallet: address
        """

        def __init__(self, platform_wallet, platform_fee, community_wallet):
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
            self.data.community_wallet = community_wallet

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
                ended_at=None,
            )

            self.data.next_campaign_id = campaign_id + sp.nat(1)
            del self.data.pending_campaigns[sp.sender]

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

            Follows checks-effects-interactions pattern.
            """
            sp.cast(params, t_burn_deposit_params)
            campaign_id = params.campaign_id
            token_id = params.token_id

            campaign = self.data.campaigns.get(
                campaign_id, error="CAMPAIGN_NOT_FOUND"
            )

            # Reject if campaign was closed
            match campaign.ended_at:
                case Some(_):
                    assert False, "CAMPAIGN_CLOSED"
                case None:
                    pass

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

            # Reject if no reward available
            assert (
                campaign.reward_balance >= campaign.reward_amount
            ), "NO_REWARD_AVAILABLE"

            # Reject self-burn
            assert sp.sender != sp.self_address, "SELF_BURN_FORBIDDEN"

            # --- Effects (before interactions) ---
            key = sp.record(campaign_id=campaign_id, address=sp.sender)
            current_credits = self.data.redeem_credits.get(
                key, default=sp.nat(0)
            )
            self.data.redeem_credits[key] = current_credits + sp.nat(1)

            # --- Interactions ---
            self._fa2_transfer(
                sp.record(
                    contract_address=campaign.burn_token_contract,
                    from_=sp.sender,
                    to_=sp.self_address,
                    token_id=token_id,
                    amount=campaign.burn_amount,
                )
            )

            self._fa2_transfer(
                sp.record(
                    contract_address=campaign.burn_token_contract,
                    from_=sp.self_address,
                    to_=sp.address(BURN_ADDRESS),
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

            Checks (eligibility rules):
            1. Campaign exists and is active
            2. total_redeems < total_max (if set)
            3. redeems(campaign_id, sender) < per_address_max (if set)
            4. redeem_credits(campaign_id, sender) >= 1
            5. reward_balance >= reward_amount

            If reward_balance reaches 0 after this redeem, the campaign
            is automatically closed (ended_at = sp.now).

            Follows checks-effects-interactions pattern.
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

            # Auto-close: if all rewards have been redeemed
            if campaign.reward_balance == sp.nat(0):
                campaign.ended_at = Some(sp.now)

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
        # Entrypoint: withdraw
        # ----------------------------------------------------------------

        @sp.entrypoint
        def withdraw(self, params):
            """
            Creator withdraws remaining reward_balance from a campaign.

            Two situations allow withdraw:
            1. Early close: creator encerra a campanha antes do end_time.
            2. Grace period: end_time ja passou, criador tem 3 dias para agir.

            Three modes (destination):
              0 = to_creator     : tokens go to the creator
              1 = to_community   : tokens go to community_wallet
              2 = burn_remaining : tokens go to burn address (irreversible)

            Only the campaign creator can call this.
            Campaign must not already be closed (ended_at must be None).
            """
            sp.cast(params, t_withdraw_params)

            campaign = self.data.campaigns.get(
                params.campaign_id, error="CAMPAIGN_NOT_FOUND"
            )

            assert sp.sender == campaign.creator, "NOT_CREATOR"
            assert campaign.reward_balance > 0, "NO_BALANCE"

            # Campaign must not already be closed
            match campaign.ended_at:
                case Some(_):
                    assert False, "CAMPAIGN_ALREADY_CLOSED"
                case None:
                    pass

            # Determine destination based on mode
            destination = sp.sender

            if params.mode == 0:
                # Mode 0: to_creator
                destination = campaign.creator

            elif params.mode == 1:
                # Mode 1: to_community
                destination = self.data.community_wallet

            elif params.mode == 2:
                # Mode 2: burn_remaining
                destination = sp.address(BURN_ADDRESS)

            else:
                assert False, "INVALID_MODE"

            # --- Effects ---
            balance = campaign.reward_balance
            campaign.reward_balance = sp.nat(0)
            campaign.ended_at = Some(sp.now)
            self.data.campaigns[params.campaign_id] = campaign

            # --- Interactions ---
            self._fa2_transfer(
                sp.record(
                    contract_address=campaign.reward_token_contract,
                    from_=sp.self_address,
                    to_=destination,
                    token_id=campaign.reward_token_id,
                    amount=balance,
                )
            )

        # ----------------------------------------------------------------
        # Entrypoint: claim_expired
        # ----------------------------------------------------------------

        @sp.entrypoint
        def claim_expired(self, campaign_id):
            """
            Anyone can call this to send remaining rewards to the community
            wallet if the creator has not withdrawn within 3 days after the
            campaign ended naturally (end_time passed).

            Only works when:
            - ended_at is None (creator did not withdraw yet)
            - end_time exists and sp.now >= end_time + GRACE_PERIOD

            Campaigns without end_time or already closed cannot be claimed.
            """
            sp.cast(campaign_id, sp.nat)

            campaign = self.data.campaigns.get(
                campaign_id, error="CAMPAIGN_NOT_FOUND"
            )
            assert campaign.reward_balance > 0, "NO_BALANCE"

            # Must not already be closed
            match campaign.ended_at:
                case Some(_):
                    assert False, "CAMPAIGN_ALREADY_CLOSED"
                case None:
                    pass

            # Must have end_time and grace period must have elapsed
            match campaign.end_time:
                case Some(end):
                    assert sp.now >= end + GRACE_PERIOD, "GRACE_PERIOD_NOT_ELAPSED"
                case None:
                    assert False, "NO_END_TIME_DEFINED"

            # --- Effects ---
            balance = campaign.reward_balance
            campaign.reward_balance = sp.nat(0)
            campaign.ended_at = Some(sp.now)
            self.data.campaigns[campaign_id] = campaign

            # --- Interactions ---
            self._fa2_transfer(
                sp.record(
                    contract_address=campaign.reward_token_contract,
                    from_=sp.self_address,
                    to_=self.data.community_wallet,
                    token_id=campaign.reward_token_id,
                    amount=balance,
                )
            )

        # ----------------------------------------------------------------
        # Entrypoint: set_community_wallet
        # ----------------------------------------------------------------

        @sp.entrypoint
        def set_community_wallet(self, new_wallet):
            """
            Admin-only: update the community wallet address.
            Only the platform_wallet (admin) can call this.
            """
            sp.cast(new_wallet, sp.address)
            assert sp.sender == self.data.platform_wallet, "NOT_ADMIN"
            self.data.community_wallet = new_wallet

        # ----------------------------------------------------------------
        # Views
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
