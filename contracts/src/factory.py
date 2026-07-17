"""
Burn-to-Redeem Factory Contract — SmartPy Implementation

This contract implements the Factory pattern for Burn-to-Redeem campaigns
on Tezos, as specified in docs/architecture/contracts/factory-spec.md.

Key design decisions:
- The creator deposits reward tokens INTO the factory to activate a campaign.
- Users send tokens to burn TO the factory; the factory forwards them to the
  burn address and grants redeem credits.
- Redeem is 100% on-chain: user calls redeem(campaign_id, quantity), factory transfers
  the reward token from its custody. Fee in tez is charged once per call regardless of quantity.

Campaign closure:
- Campaign reaches end_time naturally: GRACE_PERIOD (3 days) starts. The creator
  may call withdraw and choose the destination (creator, community, burn). If the
  creator does not act, anyone may call claim_expired and remaining rewards go to
  community_wallet.
- Creator closes early: creator calls withdraw with one of the 3 modes.
- Reward tokens are exhausted: campaign closes automatically on the last redeem.

References:
- Tezos Docs: https://gitlab.com/tezos/docs/-/tree/main/docs
- FA2 (TZIP-12): https://docs.tezos.com/architecture/tokens/FA2
- Factory Spec: docs/architecture/contracts/factory-spec.md
"""

import smartpy as sp

GRACE_PERIOD = 259200  # 3 days in seconds


@sp.module
def factory_module():
    GRACE_PERIOD = 259200  # 3 days in seconds
    # Cap redeem batch size to bound gas per transaction (FA2 transfer amount + storage).
    MAX_REDEEM_QUANTITY = 20
    BURN_ADDRESS = sp.address("tz1burnburnburnburnburnburnburjAYjjX")
    NAME_MAX_LEN = 64
    SLUG_BASE_MIN_LEN = 3
    SLUG_BASE_MAX_LEN = 40

    # ================================================================
    # FA2 Types (TZIP-12 transfer interface)
    # ================================================================

    # TZIP-12 / Objkt: txs rows must be (pair %to_ (pair %token_id %amount)), not
    # SmartPy's default alphabetical (amount, (to_, token_id)).
    t_transfer_tx: type = sp.record(
        to_=sp.address,
        token_id=sp.nat,
        amount=sp.nat,
    ).layout(("to_", ("token_id", "amount")))

    t_transfer_param: type = sp.record(
        from_=sp.address,
        txs=sp.list[t_transfer_tx],
    ).layout(("from_", "txs"))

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
        name=sp.string,
        slug_base=sp.string,
        slug=sp.string,
        burn_token_contract=sp.address,
        burn_token_ids=sp.list[sp.nat],
        burn_amount_by_token_id=sp.map[sp.nat, sp.nat],
        credits_per_redeem=sp.nat,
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
        redeem_fee=sp.mutez,
        creator_gets_split=sp.bool,
        total_credits_outstanding=sp.nat,
    )

    t_create_and_deposit_params: type = sp.record(
        name=sp.string,
        slug_base=sp.string,
        burn_token_contract=sp.address,
        burn_tokens=sp.list[sp.pair[sp.nat, sp.nat]],
        credits_per_redeem=sp.nat,
        reward_token_contract=sp.address,
        reward_token_id=sp.nat,
        reward_amount=sp.nat,
        reward_deposit=sp.nat,
        start_time=sp.option[sp.timestamp],
        end_time=sp.option[sp.timestamp],
        total_max=sp.nat,
        per_address_max=sp.nat,
        redeem_fee=sp.mutez,
    )

    t_burn_item: type = sp.pair[sp.nat, sp.nat]
    t_burn_batch_params: type = sp.record(
        campaign_id=sp.nat,
        burns=sp.list[t_burn_item],
    )

    t_withdraw_params: type = sp.record(
        campaign_id=sp.nat,
        mode=sp.nat,
    )

    t_recover_tokens_params: type = sp.record(
        contract_address=sp.address,
        token_id=sp.nat,
        amount=sp.nat,
        destination=sp.address,
    )

    t_locked_key: type = sp.record(
        contract_address=sp.address,
        token_id=sp.nat,
    )

    t_redeem_params: type = sp.record(
        campaign_id=sp.nat,
        quantity=sp.nat,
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
        - slug_index: big_map(string, nat) — resolve slug → campaign_id
        - redeem_credits: big_map((campaign_id, address), nat)
        - redeems: big_map((campaign_id, address), nat)
        - platform_fee: mutez
        - platform_wallet: address
        - community_wallet: address
        """

        def __init__(
            self,
            platform_wallet,
            platform_fee,
            community_wallet,
            redeem_fee_default,
            redeem_community_per_thousand,
            redeem_creator_per_thousand,
            redeem_platform_per_thousand,
            default_fee_community_share,
        ):
            self.data.campaigns = sp.cast(
                sp.big_map(), sp.big_map[sp.nat, t_campaign]
            )
            self.data.next_campaign_id = sp.nat(0)
            self.data.slug_index = sp.cast(
                sp.big_map(), sp.big_map[sp.string, sp.nat]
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
            self.data.redeem_fee_default = redeem_fee_default
            self.data.redeem_community_per_thousand = redeem_community_per_thousand
            self.data.redeem_creator_per_thousand = redeem_creator_per_thousand
            self.data.redeem_platform_per_thousand = redeem_platform_per_thousand
            self.data.default_fee_community_share = (
                default_fee_community_share
            )
            self.data.locked_tokens = sp.cast(
                sp.big_map(), sp.big_map[t_locked_key, sp.nat]
            )
            self.data.pending_admin = sp.cast(None, sp.option[sp.address])

        # ----------------------------------------------------------------
        # Private helpers: FA2 + slug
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

        @sp.private(with_storage="read-only")
        def _string_of_nat(self, n):
            """Convert nat to decimal string (handles 0)."""
            digits = {
                0: "0",
                1: "1",
                2: "2",
                3: "3",
                4: "4",
                5: "5",
                6: "6",
                7: "7",
                8: "8",
                9: "9",
            }
            res = ""
            if n == 0:
                res = "0"
            else:
                x = n
                while x > 0:
                    res = digits[sp.mod(x, 10)] + res
                    x = sp.fst(sp.ediv(x, 10).unwrap_some())
            return res

        @sp.private(with_storage="read-only")
        def _validate_slug_base(self, slug_base):
            """Validate slug_base charset, length, and shape (§2.3)."""
            n = sp.len(slug_base)
            assert n >= SLUG_BASE_MIN_LEN, "INVALID_SLUG_BASE"
            assert n <= SLUG_BASE_MAX_LEN, "INVALID_SLUG_BASE"

            charset = {
                "a": True,
                "b": True,
                "c": True,
                "d": True,
                "e": True,
                "f": True,
                "g": True,
                "h": True,
                "i": True,
                "j": True,
                "k": True,
                "l": True,
                "m": True,
                "n": True,
                "o": True,
                "p": True,
                "q": True,
                "r": True,
                "s": True,
                "t": True,
                "u": True,
                "v": True,
                "w": True,
                "x": True,
                "y": True,
                "z": True,
                "0": True,
                "1": True,
                "2": True,
                "3": True,
                "4": True,
                "5": True,
                "6": True,
                "7": True,
                "8": True,
                "9": True,
                "-": True,
            }

            first = sp.slice(0, 1, slug_base).unwrap_some(error="INVALID_SLUG_BASE")
            last = sp.slice(sp.as_nat(n - 1), 1, slug_base).unwrap_some(
                error="INVALID_SLUG_BASE"
            )
            assert first != "-", "INVALID_SLUG_BASE"
            assert last != "-", "INVALID_SLUG_BASE"

            if n >= 3:
                suffix = sp.slice(sp.as_nat(n - 3), 3, slug_base).unwrap_some(
                    error="INVALID_SLUG_BASE"
                )
                assert suffix != "-id", "INVALID_SLUG_BASE"

            prev_hyphen = False
            for i in sp.range(0, n):
                c = sp.slice(i, 1, slug_base).unwrap_some(error="INVALID_SLUG_BASE")
                assert c in charset, "INVALID_SLUG_BASE"
                if c == "-":
                    assert not prev_hyphen, "INVALID_SLUG_BASE"
                    prev_hyphen = True
                else:
                    prev_hyphen = False

        # ----------------------------------------------------------------
        # Entrypoint: create_and_deposit (atomic campaign creation)
        # ----------------------------------------------------------------

        @sp.entrypoint
        def create_and_deposit(self, params):
            """
            Atomic campaign creation. The creator submits the full schema
            and deposits the reward tokens in a single transaction.

            If ANY step fails (validation, fee, FA2 transfer), the entire
            transaction reverts — the creator pays nothing and can adjust
            the schema and try again.

            The creator must have approved the factory as operator for the
            reward token BEFORE calling this entrypoint.
            """
            sp.cast(params, t_create_and_deposit_params)

            # --- Checks ---
            name_len = sp.len(params.name)
            assert name_len > 0, "NAME_EMPTY"
            assert name_len <= NAME_MAX_LEN, "NAME_TOO_LONG"
            self._validate_slug_base(params.slug_base)

            assert sp.len(params.burn_tokens) > 0, "BURN_TOKENS_EMPTY"
            assert sp.len(params.burn_tokens) <= 20, "BURN_TOKENS_MAX_20"
            assert params.credits_per_redeem > 0, "CREDITS_PER_REDEEM_ZERO"
            for item in params.burn_tokens:
                assert sp.snd(item) > 0, "BURN_AMOUNT_ZERO"
            assert params.reward_amount > 0, "REWARD_AMOUNT_ZERO"
            assert params.reward_deposit > 0, "ZERO_DEPOSIT"
            assert params.reward_deposit >= params.reward_amount, "INSUFFICIENT_REWARD_DEPOSIT"
            assert sp.mod(params.reward_deposit, params.reward_amount) == 0, "DEPOSIT_NOT_MULTIPLE_OF_REWARD"
            assert sp.amount == self.data.platform_fee, "WRONG_FEE_AMOUNT"

            match params.start_time:
                case Some(start):
                    match params.end_time:
                        case Some(end):
                            assert start < end, "INVALID_TIME_WINDOW"
                        case None:
                            pass
                case None:
                    pass

            # --- Build burn_amount_by_token_id and burn_token_ids from burn_tokens ---
            burn_amount_by_token_id = sp.cast({}, sp.map[sp.nat, sp.nat])
            burn_token_ids = sp.cast([], sp.list[sp.nat])
            for item in params.burn_tokens:
                burn_amount_by_token_id[sp.fst(item)] = sp.snd(item)
                burn_token_ids = sp.cons(sp.fst(item), burn_token_ids)

            # --- Redeem fee: creator sets > 0 gets split; 0 uses platform min, creator gets nothing ---
            creator_gets_split = params.redeem_fee > sp.mutez(0)
            campaign_redeem_fee = params.redeem_fee if params.redeem_fee > sp.mutez(0) else self.data.redeem_fee_default

            # --- Effects ---
            campaign_id = self.data.next_campaign_id
            slug = params.slug_base + "-id" + self._string_of_nat(campaign_id)
            assert not (slug in self.data.slug_index), "SLUG_TAKEN"

            self.data.campaigns[campaign_id] = sp.record(
                creator=sp.sender,
                name=params.name,
                slug_base=params.slug_base,
                slug=slug,
                burn_token_contract=params.burn_token_contract,
                burn_token_ids=burn_token_ids,
                burn_amount_by_token_id=burn_amount_by_token_id,
                credits_per_redeem=params.credits_per_redeem,
                reward_token_contract=params.reward_token_contract,
                reward_token_id=params.reward_token_id,
                reward_amount=params.reward_amount,
                reward_balance=params.reward_deposit,
                start_time=params.start_time,
                end_time=params.end_time,
                total_max=params.total_max,
                per_address_max=params.per_address_max,
                total_redeems=sp.nat(0),
                ended_at=None,
                redeem_fee=campaign_redeem_fee,
                creator_gets_split=creator_gets_split,
                total_credits_outstanding=sp.nat(0),
            )
            self.data.slug_index[slug] = campaign_id
            self.data.next_campaign_id = campaign_id + sp.nat(1)

            # Track locked reward tokens for this campaign
            locked_key = sp.record(
                contract_address=params.reward_token_contract,
                token_id=params.reward_token_id,
            )
            current_locked = self.data.locked_tokens.get(locked_key, default=sp.nat(0))
            self.data.locked_tokens[locked_key] = current_locked + params.reward_deposit

            # --- Interactions ---
            if self.data.platform_fee > sp.mutez(0):
                sp.send(self.data.platform_wallet, self.data.platform_fee)

            self._fa2_transfer(
                sp.record(
                    contract_address=params.reward_token_contract,
                    from_=sp.sender,
                    to_=sp.self_address,
                    token_id=params.reward_token_id,
                    amount=params.reward_deposit,
                )
            )

            sp.emit(sp.record(
                campaign_id=campaign_id,
                slug=slug,
                creator=sp.sender,
                reward_token_contract=params.reward_token_contract,
                reward_token_id=params.reward_token_id,
                reward_amount=params.reward_amount,
                reward_deposit=params.reward_deposit,
            ), tag="CampaignCreated")

        # ----------------------------------------------------------------
        # Entrypoint: burn_batch (user burns multiple tokens in one call)
        # ----------------------------------------------------------------

        @sp.entrypoint
        def burn_batch(self, params):
            """
            User burns multiple tokens in one call. Credits = sum(amount_i / burn_amount_i).
            User must have approved the factory as operator for each token.

            The factory:
            1. Validates the campaign and each token
            2. Computes total credits (integer division per token)
            3. Grants credits (effects first)
            4. Pulls tokens from user, forwards to burn address

            Follows checks-effects-interactions pattern.
            """
            sp.cast(params, t_burn_batch_params)
            campaign_id = params.campaign_id
            burns = params.burns

            assert sp.len(burns) > 0, "BURNS_EMPTY"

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

            # Reject if total_max already reached (even if reward_balance > 0)
            if campaign.total_max > 0:
                assert (
                    campaign.total_redeems < campaign.total_max
                ), "TOTAL_MAX_REACHED"

            # Reject if no reward available
            assert (
                campaign.reward_balance >= campaign.reward_amount
            ), "NO_REWARD_AVAILABLE"

            # Reject self-burn
            assert sp.sender != sp.self_address, "SELF_BURN_FORBIDDEN"

            # Compute credits and validate each burn
            total_credits = sp.nat(0)

            for item in burns:
                token_id = sp.fst(item)
                amount = sp.snd(item)

                burn_amount = campaign.burn_amount_by_token_id.get(
                    token_id, error="TOKEN_NOT_IN_CAMPAIGN"
                )
                assert amount >= burn_amount, "INSUFFICIENT_AMOUNT"
                div_result = sp.ediv(amount, burn_amount).unwrap_some(
                    error="DIV_BY_ZERO"
                )
                total_credits = total_credits + sp.fst(div_result)

            assert total_credits > 0, "NO_CREDITS_EARNED"

            # --- Effects (before interactions) ---
            key = sp.record(campaign_id=campaign_id, address=sp.sender)
            current_credits = self.data.redeem_credits.get(
                key, default=sp.nat(0)
            )
            self.data.redeem_credits[key] = current_credits + total_credits
            campaign.total_credits_outstanding += total_credits
            self.data.campaigns[campaign_id] = campaign

            # --- Interactions: pull from user, then forward to burn ---
            burn_addr = BURN_ADDRESS
            for item in burns:
                tid = sp.fst(item)
                amt = sp.snd(item)
                transfer_arg = [
                    sp.record(
                        from_=sp.sender,
                        txs=[sp.record(to_=sp.self_address, token_id=tid, amount=amt)],
                    )
                ]
                sp.cast(transfer_arg, t_transfer_params)
                fa2 = sp.contract(
                    t_transfer_params, campaign.burn_token_contract, entrypoint="transfer"
                ).unwrap_some(error="INVALID_FA2_CONTRACT")
                sp.transfer(transfer_arg, sp.mutez(0), fa2)
            for item in burns:
                tid = sp.fst(item)
                amt = sp.snd(item)
                transfer_arg = [
                    sp.record(
                        from_=sp.self_address,
                        txs=[sp.record(to_=burn_addr, token_id=tid, amount=amt)],
                    )
                ]
                sp.cast(transfer_arg, t_transfer_params)
                fa2 = sp.contract(
                    t_transfer_params, campaign.burn_token_contract, entrypoint="transfer"
                ).unwrap_some(error="INVALID_FA2_CONTRACT")
                sp.transfer(transfer_arg, sp.mutez(0), fa2)

            sp.emit(sp.record(
                campaign_id=params.campaign_id,
                burner=sp.sender,
                credits_earned=total_credits,
            ), tag="TokensBurned")

        # ----------------------------------------------------------------
        # Entrypoint: redeem
        # ----------------------------------------------------------------

        @sp.entrypoint
        def redeem(self, params):
            """
            Redeem reward editions after burning. User passes quantity (batch size).

            redeem_fee (mutez in sp.amount) is charged once per call regardless of quantity.

            Checks:
            - quantity in [1, MAX_REDEEM_QUANTITY]
            - credits >= quantity * credits_per_redeem
            - reward_balance >= quantity * reward_amount
            - total_redeems + quantity <= total_max (if total_max > 0)
            - user_redeems + quantity <= per_address_max (if per_address_max > 0)
            """
            sp.cast(params, t_redeem_params)
            campaign_id = params.campaign_id
            qty = params.quantity

            assert qty > 0, "INVALID_REDEEM_QUANTITY"
            assert qty <= MAX_REDEEM_QUANTITY, "REDEEM_QUANTITY_TOO_LARGE"

            campaign = self.data.campaigns.get(
                campaign_id, error="CAMPAIGN_NOT_FOUND"
            )

            match campaign.ended_at:
                case Some(_):
                    assert campaign.total_credits_outstanding > 0, "CAMPAIGN_CLOSED"
                case None:
                    pass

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
                    campaign.total_redeems + qty <= campaign.total_max
                ), "TOTAL_MAX_REACHED"

            key = sp.record(campaign_id=campaign_id, address=sp.sender)
            user_redeems = self.data.redeems.get(key, default=sp.nat(0))
            if campaign.per_address_max > 0:
                assert (
                    user_redeems + qty <= campaign.per_address_max
                ), "PER_ADDRESS_MAX_REACHED"

            credits = self.data.redeem_credits.get(key, default=sp.nat(0))
            credits_needed_total = qty * campaign.credits_per_redeem
            assert credits >= credits_needed_total, "NO_REDEEM_CREDIT"

            reward_out = qty * campaign.reward_amount
            assert campaign.reward_balance >= reward_out, "REWARD_EXHAUSTED"

            assert sp.amount == campaign.redeem_fee, "INCORRECT_REDEEM_FEE"

            # --- Effects (before interactions) ---
            self.data.redeem_credits[key] = sp.as_nat(credits - credits_needed_total)
            campaign.reward_balance = sp.as_nat(
                campaign.reward_balance - reward_out
            )
            campaign.total_redeems += qty
            campaign.total_credits_outstanding = sp.as_nat(
                campaign.total_credits_outstanding - credits_needed_total
            )
            self.data.redeems[key] = user_redeems + qty

            if campaign.reward_balance == sp.nat(0):
                campaign.ended_at = sp.Some(sp.now)

            self.data.campaigns[campaign_id] = campaign

            locked_key = sp.record(
                contract_address=campaign.reward_token_contract,
                token_id=campaign.reward_token_id,
            )
            current_locked = self.data.locked_tokens.get(locked_key, default=sp.nat(0))
            self.data.locked_tokens[locked_key] = sp.as_nat(current_locked - reward_out)

            # --- Interactions ---
            self._fa2_transfer(
                sp.record(
                    contract_address=campaign.reward_token_contract,
                    from_=sp.self_address,
                    to_=sp.sender,
                    token_id=campaign.reward_token_id,
                    amount=reward_out,
                )
            )

            if campaign.redeem_fee > sp.mutez(0):
                fee = campaign.redeem_fee
                if campaign.creator_gets_split:
                    to_community = sp.split_tokens(fee, self.data.redeem_community_per_thousand, 1000)
                    to_creator = sp.split_tokens(fee, self.data.redeem_creator_per_thousand, 1000)
                    to_platform = sp.split_tokens(fee, self.data.redeem_platform_per_thousand, 1000)
                    remainder = fee - (to_community + to_creator + to_platform)
                    if to_community > sp.mutez(0):
                        sp.send(self.data.community_wallet, to_community)
                    if to_creator > sp.mutez(0):
                        sp.send(campaign.creator, to_creator)
                    if to_platform + remainder > sp.mutez(0):
                        sp.send(self.data.platform_wallet, to_platform + remainder)
                else:
                    to_community = sp.split_tokens(fee, self.data.default_fee_community_share, 1000)
                    to_platform = fee - to_community
                    if to_community > sp.mutez(0):
                        sp.send(self.data.community_wallet, to_community)
                    if to_platform > sp.mutez(0):
                        sp.send(self.data.platform_wallet, to_platform)

            sp.emit(sp.record(
                campaign_id=campaign_id,
                redeemer=sp.sender,
                quantity=qty,
                reward_amount_total=reward_out,
            ), tag="Redeemed")

        # ----------------------------------------------------------------
        # Entrypoint: withdraw
        # ----------------------------------------------------------------

        @sp.entrypoint
        def withdraw(self, params):
            """
            Creator withdraws remaining reward_balance from a campaign.

            Two situations allow withdraw:
            1. Early close: creator closes the campaign before end_time.
            2. Grace period: end_time already passed, creator still has 3 days to act.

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

            # Campaign must not already be closed (check before NO_BALANCE so double withdraw fails with CAMPAIGN_ALREADY_CLOSED)
            match campaign.ended_at:
                case Some(_):
                    assert False, "CAMPAIGN_ALREADY_CLOSED"
                case None:
                    pass

            assert sp.sender == campaign.creator, "NOT_CREATOR"
            assert campaign.reward_balance > 0, "NO_BALANCE"

            # Determine destination based on mode
            destination = sp.sender

            if params.mode == 0:
                destination = campaign.creator
            else:
                if params.mode == 1:
                    destination = self.data.community_wallet
                else:
                    if params.mode == 2:
                        destination = BURN_ADDRESS
                    else:
                        assert False, "INVALID_MODE"

            # --- Effects ---
            # Only the uncommitted portion can be withdrawn.
            # Committed = credits still outstanding × reward_amount (owed to users who already burned)
            committed = campaign.total_credits_outstanding * campaign.reward_amount
            available_to_withdraw = sp.as_nat(campaign.reward_balance - committed, error="CREDITS_EXCEED_BALANCE")
            assert available_to_withdraw > 0, "NO_WITHDRAWABLE_BALANCE"
            balance = available_to_withdraw
            campaign.reward_balance = committed
            campaign.ended_at = sp.Some(sp.now)
            self.data.campaigns[params.campaign_id] = campaign

            # Release all remaining locked tokens for this campaign
            locked_key = sp.record(
                contract_address=campaign.reward_token_contract,
                token_id=campaign.reward_token_id,
            )
            current_locked = self.data.locked_tokens.get(locked_key, default=sp.nat(0))
            self.data.locked_tokens[locked_key] = sp.as_nat(current_locked - balance)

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

            sp.emit(sp.record(
                campaign_id=params.campaign_id,
                creator=campaign.creator,
                amount_withdrawn=balance,
                destination_mode=params.mode,
            ), tag="Withdrawn")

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

            # Must not already be closed (check before NO_BALANCE so double claim fails with CAMPAIGN_ALREADY_CLOSED)
            match campaign.ended_at:
                case Some(_):
                    assert False, "CAMPAIGN_ALREADY_CLOSED"
                case None:
                    pass

            assert campaign.reward_balance > 0, "NO_BALANCE"

            # Must have end_time and grace period must have elapsed
            match campaign.end_time:
                case Some(end):
                    assert sp.now >= sp.add_seconds(end, GRACE_PERIOD), "GRACE_PERIOD_NOT_ELAPSED"
                case None:
                    assert False, "NO_END_TIME_DEFINED"

            # --- Effects ---
            balance = campaign.reward_balance
            campaign.reward_balance = sp.nat(0)
            campaign.ended_at = sp.Some(sp.now)
            self.data.campaigns[campaign_id] = campaign

            # Release all remaining locked tokens for this campaign
            locked_key = sp.record(
                contract_address=campaign.reward_token_contract,
                token_id=campaign.reward_token_id,
            )
            current_locked = self.data.locked_tokens.get(locked_key, default=sp.nat(0))
            self.data.locked_tokens[locked_key] = sp.as_nat(current_locked - balance)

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
        # Entrypoint: set_platform_fee
        # ----------------------------------------------------------------

        @sp.entrypoint
        def set_platform_fee(self, new_fee):
            """
            Admin-only: update the platform fee (mutez).
            Only the platform_wallet (admin) can call this.
            """
            sp.cast(new_fee, sp.mutez)
            assert sp.sender == self.data.platform_wallet, "NOT_ADMIN"
            self.data.platform_fee = new_fee

        # ----------------------------------------------------------------
        # Entrypoint: set_platform_wallet
        # ----------------------------------------------------------------

        @sp.entrypoint
        def propose_admin(self, new_wallet):
            """
            Admin-only: propose a new platform wallet (admin).
            The new address must call accept_admin() to confirm.
            Until confirmed, the current platform_wallet remains active.
            """
            sp.cast(new_wallet, sp.address)
            assert sp.sender == self.data.platform_wallet, "NOT_ADMIN"
            self.data.pending_admin = sp.Some(new_wallet)

        @sp.entrypoint
        def accept_admin(self):
            """
            Completes the two-step admin transfer.
            Must be called by the address previously set via propose_admin().
            """
            pending = self.data.pending_admin.unwrap_some(error="NO_PENDING_ADMIN")
            assert sp.sender == pending, "NOT_PENDING_ADMIN"
            self.data.platform_wallet = pending
            self.data.pending_admin = None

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

        @sp.entrypoint
        def set_redeem_fee_split(self, params):
            """
            Admin-only: set split when creator defines fee > 0.
            params: record(community_per_thousand, creator_per_thousand, platform_per_thousand)
            Sum must equal 1000.
            """
            sp.cast(
                params,
                sp.record(
                    community_per_thousand=sp.nat,
                    creator_per_thousand=sp.nat,
                    platform_per_thousand=sp.nat,
                ),
            )
            assert sp.sender == self.data.platform_wallet, "NOT_ADMIN"
            assert (
                params.community_per_thousand
                + params.creator_per_thousand
                + params.platform_per_thousand
                == 1000
            ), "SPLIT_MUST_SUM_1000"
            self.data.redeem_community_per_thousand = params.community_per_thousand
            self.data.redeem_creator_per_thousand = params.creator_per_thousand
            self.data.redeem_platform_per_thousand = params.platform_per_thousand

        @sp.entrypoint
        def set_redeem_fee_default(self, new_min):
            """
            Admin-only: set minimum redeem fee when creator chooses 0.
            new_min: mutez
            """
            sp.cast(new_min, sp.mutez)
            assert sp.sender == self.data.platform_wallet, "NOT_ADMIN"
            self.data.redeem_fee_default = new_min

        @sp.entrypoint
        def set_default_fee_split(self, community_per_thousand):
            """
            Admin-only: set community % when creator chose 0 (rest goes to platform).
            """
            sp.cast(community_per_thousand, sp.nat)
            assert sp.sender == self.data.platform_wallet, "NOT_ADMIN"
            assert community_per_thousand <= 1000, "INVALID_PERCENT"
            self.data.default_fee_community_share = (
                community_per_thousand
            )

        # ----------------------------------------------------------------
        # Entrypoint: recover_tez
        # ----------------------------------------------------------------

        @sp.entrypoint
        def recover_tez(self):
            """
            Admin-only: withdraw any tez stuck in the contract
            (e.g. from direct on-chain calls that sent excess tez).
            Sends the entire tez balance of the contract to platform_wallet.
            """
            assert sp.sender == self.data.platform_wallet, "NOT_ADMIN"
            balance = sp.balance
            assert balance > sp.mutez(0), "NO_EXCESS_TEZ"
            sp.send(self.data.platform_wallet, balance)

        # ----------------------------------------------------------------
        # Entrypoint: recover_tokens
        # ----------------------------------------------------------------

        @sp.entrypoint
        def recover_tokens(self, params):
            """
            Admin-only: withdraw FA2 tokens stuck in the contract
            (e.g. sent by mistake to the wrong address).
            Use with care: do not withdraw tokens that belong to active campaigns.
            """
            sp.cast(params, t_recover_tokens_params)
            assert sp.sender == self.data.platform_wallet, "NOT_ADMIN"
            assert params.amount > sp.nat(0), "ZERO_AMOUNT"

            # Check balance via FA2 get_balance view (requires target to support it)
            balance = sp.view(
                "get_balance",
                params.contract_address,
                sp.record(owner=sp.self_address, token_id=params.token_id),
                sp.nat,
            ).unwrap_some(error="BALANCE_VIEW_NOT_SUPPORTED")

            # Guard: only allow withdrawing tokens NOT committed to active campaigns
            locked_key = sp.record(
                contract_address=params.contract_address,
                token_id=params.token_id,
            )
            locked = self.data.locked_tokens.get(locked_key, default=sp.nat(0))
            available = sp.as_nat(balance - locked, error="LOCKED_EXCEEDS_BALANCE")
            assert available >= params.amount, "AMOUNT_EXCEEDS_UNLOCKED_BALANCE"

            self._fa2_transfer(
                sp.record(
                    contract_address=params.contract_address,
                    from_=sp.self_address,
                    to_=params.destination,
                    token_id=params.token_id,
                    amount=params.amount,
                )
            )

        # ----------------------------------------------------------------
        # Views
        # ----------------------------------------------------------------

        @sp.onchain_view
        def get_platform_fee(self):
            """Returns the current platform fee (mutez)."""
            return self.data.platform_fee

        @sp.onchain_view
        def get_campaign(self, campaign_id):
            """Returns the full campaign data for a given campaign_id."""
            sp.cast(campaign_id, sp.nat)
            return self.data.campaigns.get(
                campaign_id, error="CAMPAIGN_NOT_FOUND"
            )

        @sp.onchain_view
        def get_campaign_by_slug(self, slug):
            """Resolve on-chain slug to campaign record."""
            sp.cast(slug, sp.string)
            campaign_id = self.data.slug_index.get(slug, error="SLUG_NOT_FOUND")
            return self.data.campaigns.get(
                campaign_id, error="CAMPAIGN_NOT_FOUND"
            )

        @sp.onchain_view
        def get_campaign_id_by_slug(self, slug):
            """Resolve on-chain slug to campaign_id."""
            sp.cast(slug, sp.string)
            return self.data.slug_index.get(slug, error="SLUG_NOT_FOUND")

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

        @sp.onchain_view
        def get_redeem_fee_split(self):
            """Returns (community, creator, platform) per thousand when creator defines fee."""
            return sp.record(
                community=self.data.redeem_community_per_thousand,
                creator=self.data.redeem_creator_per_thousand,
                platform=self.data.redeem_platform_per_thousand,
            )

        @sp.onchain_view
        def get_redeem_fee_default(self):
            """Returns minimum redeem fee (mutez) when creator chooses 0."""
            return self.data.redeem_fee_default

        @sp.onchain_view
        def get_default_fee_split(self):
            """Returns community per thousand when creator chose 0 (rest = platform)."""
            return self.data.default_fee_community_share
