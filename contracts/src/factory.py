"""
Burn-to-Redeem Factory Contract — SmartPy Implementation

This contract implements the Factory pattern for Burn-to-Redeem campaigns
on Tezos, as specified in docs/architecture/contracts/factory-spec.md.

Key design decisions:
- The creator deposits reward tokens INTO the factory to activate a campaign.
- Users send tokens to burn TO the factory; the factory forwards them to the
  burn address and grants redeem credits.
- Redeem is 100% on-chain: user calls redeem(campaign_id, quantity), factory transfers
  the reward token from its custody. Fee model:
  - creator_fee = 0   -> charge redeem_fee_default once
  - creator_fee > 0   -> charge (quantity * creator_fee) + platform surcharge
  - creation guard     -> creator_fee must be 0 or >= redeem_fee_default

Roles (naming):
- platform_wallet: single privileged address. It is BOTH the operator (only address
  allowed to call the configuration entrypoints) AND the platform treasury (receives
  the creation fee and the platform share of redeem fees). There is no separate
  "admin" concept; authorization is always "sender must equal platform_wallet".
- community_wallet: receives the community share of redeem fees and any rewards left
  after the grace period (claim_expired) or a community-mode withdraw.
- campaign.creator: owns a campaign and receives the creator share of redeem fees.

Campaign closure:
- Campaign reaches end_time naturally: redeem stops (credits forfeit). Storage
  grace_period (default 3 days) starts for the creator to call withdraw. If the
  creator does not act, anyone may call claim_expired and remaining rewards go
  to community_wallet.
- Creator closes early: creator calls withdraw (uncommitted rewards only). Committed
  balance is floor(credits_outstanding / credits_per_redeem) × reward_amount.
  ended_at is set and grace_period starts immediately — users with credits may redeem
  during that window. After that, claim_expired sends any leftover committed rewards
  to community_wallet and remaining credits are forfeit.
- Reward tokens are exhausted: campaign closes automatically on the last redeem.
- platform_wallet may set_grace_period within GRACE_PERIOD_MIN..MAX (global; applies
  to open campaigns immediately).

References:
- Tezos Docs: https://gitlab.com/tezos/docs/-/tree/main/docs
- FA2 (TZIP-12): https://docs.tezos.com/architecture/tokens/FA2
- Factory Spec: docs/architecture/contracts/factory-spec.md
"""

import smartpy as sp


@sp.module
def factory_module():
    # Admin-configurable grace window (seconds). Bounds for set_grace_period / __init__.
    # Initial value is passed at originate (deploy config); DEFAULT is the usual mainnet seed.
    DEFAULT_GRACE_PERIOD = 259200  # 3 days
    GRACE_PERIOD_MIN = 86400  # 1 day
    GRACE_PERIOD_MAX = 1209600  # 14 days
    # Hard ceilings for admin-configurable caps (and __init__ validation).
    MAX_REDEEM_QUANTITY_HARD_CAP = 20
    MAX_BURN_ITEMS_HARD_CAP = 20
    MAX_REDEEM_PLATFORM_SURCHARGE_PER_THOUSAND = 250  # 25.0%
    BURN_ADDRESS = sp.address("tz1burnburnburnburnburnburnburjAYjjX")
    NAME_MAX_LEN = 64
    SLUG_BASE_MIN_LEN = 3
    SLUG_BASE_MAX_LEN = 40

    # Withdraw destination modes (see the `withdraw` entrypoint `mode` param).
    WITHDRAW_TO_CREATOR = 0
    WITHDRAW_TO_COMMUNITY = 1
    WITHDRAW_TO_BURN = 2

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
        redeem_quantity_total=sp.nat,
        ended_at=sp.option[sp.timestamp],
        redeem_fee=sp.mutez,
        uses_custom_redeem_fee=sp.bool,
        credits_outstanding=sp.nat,
    )

    t_create_and_deposit_params: type = sp.record(
        name=sp.string,
        slug_base=sp.string,
        burn_token_contract=sp.address,
        burn_items=sp.list[sp.pair[sp.nat, sp.nat]],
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
        burn_items=sp.list[t_burn_item],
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
        - redeem_credits_by_user: big_map((campaign_id, address), nat) — pending credits
        - redeem_quantity_by_user: big_map((campaign_id, address), nat) — reward units redeemed
        - platform_fee: mutez — campaign creation fee
        - platform_wallet: address — operator + platform treasury
        - pending_platform_wallet: option(address) — two-step transfer target
        - community_wallet: address — community treasury
        - redeem_fee_default: mutez — redeem fee charged once when creator fee is 0
        - redeem_split_community/creator/platform_per_thousand: nat — custom-fee split
        - redeem_min_fee_community_per_thousand: nat — community share of the minimum fee
        - redeem_platform_surcharge_per_thousand: nat — platform extra (per-thousand of creator fee) when creator fee > 0
          (capped at MAX_REDEEM_PLATFORM_SURCHARGE_PER_THOUSAND and capped in mutez by redeem_fee_default)
        - max_create_burn_items: nat — max burn_items length on create_and_deposit (1..20)
        - max_burn_batch_items: nat — max burn_items length on burn_batch (1..20)
        - max_redeem_quantity: nat — max redeem quantity per call (1..20)
        - grace_period: int — seconds after end_time / ended_at for withdraw / post-close redeem
        - locked_tokens: big_map((contract, token_id), nat) — reward tokens committed
        """

        def __init__(
            self,
            platform_wallet,
            platform_fee,
            community_wallet,
            redeem_fee_default,
            redeem_split_community_per_thousand,
            redeem_split_creator_per_thousand,
            redeem_split_platform_per_thousand,
            redeem_min_fee_community_per_thousand,
            redeem_platform_surcharge_per_thousand,
            max_create_burn_items,
            max_burn_batch_items,
            max_redeem_quantity,
            grace_period,
        ):
            # Mirror setter invariants so a misconfigured originate fails fast.
            assert (
                redeem_split_community_per_thousand
                + redeem_split_creator_per_thousand
                + redeem_split_platform_per_thousand
                == 1000
            ), "SPLIT_MUST_SUM_1000"
            assert redeem_min_fee_community_per_thousand <= 1000, "INVALID_PERCENT"
            assert (
                redeem_platform_surcharge_per_thousand
                <= MAX_REDEEM_PLATFORM_SURCHARGE_PER_THOUSAND
            ), "INVALID_PERCENT"
            assert max_create_burn_items > 0, "MAX_BURN_ITEMS_OUT_OF_RANGE"
            assert max_create_burn_items <= MAX_BURN_ITEMS_HARD_CAP, "MAX_BURN_ITEMS_OUT_OF_RANGE"
            assert max_burn_batch_items > 0, "MAX_BURN_ITEMS_OUT_OF_RANGE"
            assert max_burn_batch_items <= MAX_BURN_ITEMS_HARD_CAP, "MAX_BURN_ITEMS_OUT_OF_RANGE"
            assert max_redeem_quantity > 0, "MAX_REDEEM_QUANTITY_OUT_OF_RANGE"
            assert (
                max_redeem_quantity <= MAX_REDEEM_QUANTITY_HARD_CAP
            ), "MAX_REDEEM_QUANTITY_OUT_OF_RANGE"
            assert grace_period >= GRACE_PERIOD_MIN, "GRACE_PERIOD_OUT_OF_RANGE"
            assert grace_period <= GRACE_PERIOD_MAX, "GRACE_PERIOD_OUT_OF_RANGE"

            self.data.campaigns = sp.cast(
                sp.big_map(), sp.big_map[sp.nat, t_campaign]
            )
            self.data.next_campaign_id = sp.nat(0)
            self.data.slug_index = sp.cast(
                sp.big_map(), sp.big_map[sp.string, sp.nat]
            )
            self.data.redeem_credits_by_user = sp.cast(
                sp.big_map(), sp.big_map[t_campaign_address_key, sp.nat]
            )
            self.data.redeem_quantity_by_user = sp.cast(
                sp.big_map(), sp.big_map[t_campaign_address_key, sp.nat]
            )
            self.data.platform_wallet = platform_wallet
            self.data.platform_fee = platform_fee
            self.data.community_wallet = community_wallet
            self.data.redeem_fee_default = redeem_fee_default
            self.data.redeem_split_community_per_thousand = redeem_split_community_per_thousand
            self.data.redeem_split_creator_per_thousand = redeem_split_creator_per_thousand
            self.data.redeem_split_platform_per_thousand = redeem_split_platform_per_thousand
            self.data.redeem_min_fee_community_per_thousand = (
                redeem_min_fee_community_per_thousand
            )
            self.data.redeem_platform_surcharge_per_thousand = (
                redeem_platform_surcharge_per_thousand
            )
            self.data.locked_tokens = sp.cast(
                sp.big_map(), sp.big_map[t_locked_key, sp.nat]
            )
            self.data.pending_platform_wallet = sp.cast(None, sp.option[sp.address])
            # Initial caps / grace come from deploy config (admin-tunable after originate).
            self.data.max_create_burn_items = max_create_burn_items
            self.data.max_burn_batch_items = max_burn_batch_items
            self.data.max_redeem_quantity = max_redeem_quantity
            self.data.grace_period = grace_period

        # ----------------------------------------------------------------
        # Private helpers: FA2 + slug
        # ----------------------------------------------------------------

        @sp.private(with_storage="read-only", with_operations=True)
        def _fa2_transfer_many(self, contract_address, from_, txs):
            """Emit one FA2 transfer with an arbitrary txs list (TZIP-12 batch)."""
            transfer_arg = [
                sp.record(
                    from_=from_,
                    txs=txs,
                )
            ]
            sp.cast(transfer_arg, t_transfer_params)
            fa2_contract = sp.contract(
                t_transfer_params, contract_address, entrypoint="transfer"
            ).unwrap_some(error="INVALID_FA2_CONTRACT")
            sp.transfer(transfer_arg, sp.mutez(0), fa2_contract)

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

            assert sp.len(params.burn_items) > 0, "BURN_TOKENS_EMPTY"
            assert (
                sp.len(params.burn_items) <= self.data.max_create_burn_items
            ), "CREATE_BURN_ITEMS_TOO_MANY"
            assert params.credits_per_redeem > 0, "CREDITS_PER_REDEEM_ZERO"
            for item in params.burn_items:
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

            # --- Build burn_amount_by_token_id from burn_items (unique token_ids) ---
            burn_amount_by_token_id = sp.cast({}, sp.map[sp.nat, sp.nat])
            for item in params.burn_items:
                token_id = sp.fst(item)
                assert not (token_id in burn_amount_by_token_id), "DUPLICATE_TOKEN_ID"
                burn_amount_by_token_id[token_id] = sp.snd(item)

            # --- Redeem fee: allow 0, or enforce floor tied to redeem_fee_default ---
            assert (
                params.redeem_fee == sp.mutez(0)
                or params.redeem_fee >= self.data.redeem_fee_default
            ), "REDEEM_FEE_BELOW_DEFAULT"
            uses_custom_redeem_fee = params.redeem_fee > sp.mutez(0)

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
                redeem_quantity_total=sp.nat(0),
                ended_at=None,
                redeem_fee=params.redeem_fee,
                uses_custom_redeem_fee=uses_custom_redeem_fee,
                credits_outstanding=sp.nat(0),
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
            4. Pulls all tokens from the user in one FA2 transfer, then
               forwards them to the burn address in a second FA2 transfer

            Checks:
            - campaign open (not ended_at), within start/end time if set
            - reward_balance >= reward_amount
            - unique token_id per row (no duplicates in burn_items)
            - each burn token in campaign, amount >= burn_amount
            - total credits earned > 0
            - redeem-slot budget (AR-1): already_redeemed +
              floor((pending_credits + new) / credits_per_redeem)
              <= per_address_max / total_max when those caps are set
            - reward backing (AR-2): floor((outstanding + new) / cpr)
              * reward_amount <= reward_balance
            """
            sp.cast(params, t_burn_batch_params)
            campaign_id = params.campaign_id
            burn_items = params.burn_items

            assert sp.len(burn_items) > 0, "BURNS_EMPTY"
            assert (
                sp.len(burn_items) <= self.data.max_burn_batch_items
            ), "BURN_BATCH_ITEMS_TOO_MANY"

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

            # Reject if no reward available
            assert (
                campaign.reward_balance >= campaign.reward_amount
            ), "NO_REWARD_AVAILABLE"

            # Reject self-burn
            assert sp.sender != sp.self_address, "SELF_BURN_FORBIDDEN"

            # Compute credits, validate each burn, and pre-build FA2 txs lists.
            # One pull + one forward op (not 2N) — order of txs does not matter.
            # Reject duplicate token_id rows (RA-2): per-row floor must not
            # under-credit vs a single aggregated amount for the same id.
            total_credits = sp.nat(0)
            burn_addr = BURN_ADDRESS
            pull_txs = sp.cast([], sp.list[t_transfer_tx])
            forward_txs = sp.cast([], sp.list[t_transfer_tx])
            seen_token_ids = sp.cast({}, sp.map[sp.nat, sp.nat])

            for item in burn_items:
                token_id = sp.fst(item)
                amount = sp.snd(item)

                assert not (token_id in seen_token_ids), "DUPLICATE_TOKEN_ID_IN_BATCH"
                seen_token_ids[token_id] = sp.nat(1)

                burn_amount = campaign.burn_amount_by_token_id.get(
                    token_id, error="TOKEN_NOT_IN_CAMPAIGN"
                )
                assert amount >= burn_amount, "INSUFFICIENT_AMOUNT"
                div_result = sp.ediv(amount, burn_amount).unwrap_some(
                    error="DIV_BY_ZERO"
                )
                total_credits = total_credits + sp.fst(div_result)
                pull_txs = sp.cons(
                    sp.record(
                        to_=sp.self_address, token_id=token_id, amount=amount
                    ),
                    pull_txs,
                )
                forward_txs = sp.cons(
                    sp.record(to_=burn_addr, token_id=token_id, amount=amount),
                    forward_txs,
                )

            assert total_credits > 0, "NO_CREDITS_EARNED"

            key = sp.record(campaign_id=campaign_id, address=sp.sender)
            current_credits = self.data.redeem_credits_by_user.get(
                key, default=sp.nat(0)
            )
            cpr = campaign.credits_per_redeem

            # AR-1: cap issuance by redeem slots (pending + new), not only
            # credits already spent via redeem (RA-1 Strict was incomplete).
            if campaign.per_address_max > 0:
                user_redeem_quantity = self.data.redeem_quantity_by_user.get(
                    key, default=sp.nat(0)
                )
                pending_redeem_slots = sp.fst(
                    sp.ediv(
                        current_credits + total_credits, cpr
                    ).unwrap_some(error="DIV_BY_ZERO")
                )
                assert (
                    user_redeem_quantity + pending_redeem_slots
                    <= campaign.per_address_max
                ), "PER_ADDRESS_MAX_REACHED"

            if campaign.total_max > 0:
                pending_total_slots = sp.fst(
                    sp.ediv(
                        campaign.credits_outstanding + total_credits, cpr
                    ).unwrap_some(error="DIV_BY_ZERO")
                )
                assert (
                    campaign.redeem_quantity_total + pending_total_slots
                    <= campaign.total_max
                ), "TOTAL_MAX_REACHED"

            # AR-2: every full redeem unit implied by outstanding credits must
            # be backed by reward_balance (burn is irreversible).
            redeemable_after = sp.fst(
                sp.ediv(
                    campaign.credits_outstanding + total_credits, cpr
                ).unwrap_some(error="DIV_BY_ZERO")
            )
            assert (
                redeemable_after * campaign.reward_amount
                <= campaign.reward_balance
            ), "NO_REWARD_AVAILABLE"

            # --- Effects (before interactions) ---
            self.data.redeem_credits_by_user[key] = current_credits + total_credits
            campaign.credits_outstanding += total_credits
            self.data.campaigns[campaign_id] = campaign

            # --- Interactions: one pull batch, then one forward-to-burn batch ---
            self._fa2_transfer_many(
                sp.record(
                    contract_address=campaign.burn_token_contract,
                    from_=sp.sender,
                    txs=pull_txs,
                )
            )
            self._fa2_transfer_many(
                sp.record(
                    contract_address=campaign.burn_token_contract,
                    from_=sp.self_address,
                    txs=forward_txs,
                )
            )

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

            Fee model:
            - campaign.redeem_fee == 0: charge redeem_fee_default once per call.
            - campaign.redeem_fee > 0: charge quantity * campaign.redeem_fee plus
              a platform surcharge computed from campaign.redeem_fee.
              The surcharge is capped by redeem_fee_default.

            Checks:
            - quantity in [1, max_redeem_quantity]
            - if ended_at set: credits outstanding and within grace_period from close
            - if open: start_time / end_time window (past end_time = no redeem)
            - credits >= quantity * credits_per_redeem
            - reward_balance >= quantity * reward_amount
            - redeem_quantity_total + quantity <= total_max (if total_max > 0)
            - user redeem quantity + quantity <= per_address_max (if per_address_max > 0)
            """
            sp.cast(params, t_redeem_params)
            campaign_id = params.campaign_id
            qty = params.quantity

            assert qty > 0, "INVALID_REDEEM_QUANTITY"
            assert qty <= self.data.max_redeem_quantity, "REDEEM_QUANTITY_TOO_LARGE"

            campaign = self.data.campaigns.get(
                campaign_id, error="CAMPAIGN_NOT_FOUND"
            )

            # Closed by creator (or last redeem): redeem only during post-close grace.
            # Open campaign: normal start/end time window (past end_time = forfeit).
            if campaign.ended_at.is_some():
                closed_at = campaign.ended_at.unwrap_some()
                assert campaign.credits_outstanding > 0, "CAMPAIGN_CLOSED"
                assert sp.now < sp.add_seconds(
                    closed_at, self.data.grace_period
                ), "CAMPAIGN_CLOSED"
            else:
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
                    campaign.redeem_quantity_total + qty <= campaign.total_max
                ), "TOTAL_MAX_REACHED"

            key = sp.record(campaign_id=campaign_id, address=sp.sender)
            user_redeem_quantity = self.data.redeem_quantity_by_user.get(key, default=sp.nat(0))
            if campaign.per_address_max > 0:
                assert (
                    user_redeem_quantity + qty <= campaign.per_address_max
                ), "PER_ADDRESS_MAX_REACHED"

            credits = self.data.redeem_credits_by_user.get(key, default=sp.nat(0))
            credits_needed_total = qty * campaign.credits_per_redeem
            assert credits >= credits_needed_total, "NO_REDEEM_CREDIT"

            reward_out = qty * campaign.reward_amount
            assert campaign.reward_balance >= reward_out, "REWARD_EXHAUSTED"

            creator_fee = campaign.redeem_fee
            creator_fee_total = sp.split_tokens(creator_fee, qty, 1)
            uncapped_platform_surcharge = (
                sp.split_tokens(
                    creator_fee,
                    self.data.redeem_platform_surcharge_per_thousand,
                    1000,
                )
                if creator_fee > sp.mutez(0)
                else sp.mutez(0)
            )
            platform_surcharge = (
                self.data.redeem_fee_default
                if uncapped_platform_surcharge > self.data.redeem_fee_default
                else uncapped_platform_surcharge
            )
            expected_fee = (
                self.data.redeem_fee_default
                if creator_fee == sp.mutez(0)
                else creator_fee_total + platform_surcharge
            )
            assert sp.amount == expected_fee, "INCORRECT_REDEEM_FEE"

            # --- Effects (before interactions) ---
            self.data.redeem_credits_by_user[key] = sp.as_nat(credits - credits_needed_total)
            campaign.reward_balance = sp.as_nat(
                campaign.reward_balance - reward_out
            )
            campaign.redeem_quantity_total += qty
            campaign.credits_outstanding = sp.as_nat(
                campaign.credits_outstanding - credits_needed_total
            )
            self.data.redeem_quantity_by_user[key] = user_redeem_quantity + qty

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

            if creator_fee == sp.mutez(0):
                fee = self.data.redeem_fee_default
                if fee > sp.mutez(0):
                    to_community = sp.split_tokens(
                        fee, self.data.redeem_min_fee_community_per_thousand, 1000
                    )
                    to_platform = fee - to_community
                    if to_community > sp.mutez(0):
                        sp.send(self.data.community_wallet, to_community)
                    if to_platform > sp.mutez(0):
                        sp.send(self.data.platform_wallet, to_platform)
            else:
                to_community = sp.split_tokens(
                    creator_fee_total, self.data.redeem_split_community_per_thousand, 1000
                )
                to_creator = sp.split_tokens(
                    creator_fee_total, self.data.redeem_split_creator_per_thousand, 1000
                )
                to_platform = sp.split_tokens(
                    creator_fee_total, self.data.redeem_split_platform_per_thousand, 1000
                )
                remainder = creator_fee_total - (to_community + to_creator + to_platform)
                if to_community > sp.mutez(0):
                    sp.send(self.data.community_wallet, to_community)
                if to_creator > sp.mutez(0):
                    sp.send(campaign.creator, to_creator)
                if to_platform + remainder > sp.mutez(0):
                    sp.send(self.data.platform_wallet, to_platform + remainder)
                if platform_surcharge > sp.mutez(0):
                    sp.send(self.data.platform_wallet, platform_surcharge)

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
            Creator withdraws the uncommitted reward_balance and closes the campaign.

            Two situations allow withdraw:
            1. Early close: creator closes before end_time.
            2. After natural end_time: creator still has storage grace_period to act
               before claim_expired.

            Sets ended_at = now. That starts grace_period for holders with outstanding
            credits: they may redeem during that window; afterwards claim_expired
            sends leftover committed rewards to community_wallet.

            Three modes (destination of the uncommitted portion):
              WITHDRAW_TO_CREATOR   (0) : tokens go to the creator
              WITHDRAW_TO_COMMUNITY (1) : tokens go to community_wallet
              WITHDRAW_TO_BURN      (2) : tokens go to burn address (irreversible)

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

            if params.mode == WITHDRAW_TO_CREATOR:
                destination = campaign.creator
            else:
                if params.mode == WITHDRAW_TO_COMMUNITY:
                    destination = self.data.community_wallet
                else:
                    if params.mode == WITHDRAW_TO_BURN:
                        destination = BURN_ADDRESS
                    else:
                        assert False, "INVALID_WITHDRAW_MODE"

            # --- Effects ---
            # Only the uncommitted portion can be withdrawn.
            # Committed = full redeem units still owed × reward_amount.
            # Aligns with redeem: each redeem costs credits_per_redeem credits and
            # pays reward_amount. Leftover credits (not a full unit) do not lock tokens.
            redeemable_qty = sp.fst(
                sp.ediv(
                    campaign.credits_outstanding, campaign.credits_per_redeem
                ).unwrap_some(error="CREDITS_PER_REDEEM_ZERO")
            )
            committed = redeemable_qty * campaign.reward_amount
            available_to_withdraw = sp.as_nat(
                campaign.reward_balance - committed, error="CREDITS_EXCEED_BALANCE"
            )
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
            Anyone can send remaining rewards to community_wallet after grace_period.

            Two cases (same storage grace_period):
            1. Natural end: ended_at is None, end_time exists, and
               sp.now >= end_time + grace_period (creator never withdrew).
            2. After creator withdraw: ended_at is set, and
               sp.now >= ended_at + grace_period (users did not redeem committed
               rewards in time — leftover goes to community).

            Requires reward_balance > 0.
            """
            sp.cast(campaign_id, sp.nat)

            campaign = self.data.campaigns.get(
                campaign_id, error="CAMPAIGN_NOT_FOUND"
            )

            assert campaign.reward_balance > 0, "NO_BALANCE"

            # Grace anchor: creator close → ended_at; else natural end_time
            # (no nested match — SmartPy limitation)
            if campaign.ended_at.is_some():
                closed_at = campaign.ended_at.unwrap_some()
                assert sp.now >= sp.add_seconds(
                    closed_at, self.data.grace_period
                ), "GRACE_PERIOD_NOT_ELAPSED"
            else:
                match campaign.end_time:
                    case Some(end):
                        assert sp.now >= sp.add_seconds(
                            end, self.data.grace_period
                        ), "GRACE_PERIOD_NOT_ELAPSED"
                    case None:
                        assert False, "NO_END_TIME_DEFINED"

            # --- Effects ---
            balance = campaign.reward_balance
            campaign.reward_balance = sp.nat(0)
            if campaign.ended_at.is_some():
                pass
            else:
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

            sp.emit(sp.record(
                campaign_id=campaign_id,
                amount=balance,
                claimer=sp.sender,
            ), tag="ExpiredClaimed")

        # ----------------------------------------------------------------
        # Entrypoint: set_platform_fee
        # ----------------------------------------------------------------

        @sp.entrypoint
        def set_platform_fee(self, new_fee):
            """
            Update the platform fee (mutez). Only platform_wallet may call this.
            """
            sp.cast(new_fee, sp.mutez)
            assert sp.sender == self.data.platform_wallet, "NOT_PLATFORM_WALLET"
            self.data.platform_fee = new_fee

        @sp.entrypoint
        def set_max_create_burn_items(self, new_max):
            """
            Cap burn_items length on create_and_deposit. Range 1..MAX_BURN_ITEMS_HARD_CAP.
            Only platform_wallet may call this.
            """
            sp.cast(new_max, sp.nat)
            assert sp.sender == self.data.platform_wallet, "NOT_PLATFORM_WALLET"
            assert new_max > 0, "MAX_BURN_ITEMS_OUT_OF_RANGE"
            assert new_max <= MAX_BURN_ITEMS_HARD_CAP, "MAX_BURN_ITEMS_OUT_OF_RANGE"
            self.data.max_create_burn_items = new_max

        @sp.entrypoint
        def set_max_burn_batch_items(self, new_max):
            """
            Cap burn_items length on burn_batch. Range 1..MAX_BURN_ITEMS_HARD_CAP.
            Only platform_wallet may call this.
            """
            sp.cast(new_max, sp.nat)
            assert sp.sender == self.data.platform_wallet, "NOT_PLATFORM_WALLET"
            assert new_max > 0, "MAX_BURN_ITEMS_OUT_OF_RANGE"
            assert new_max <= MAX_BURN_ITEMS_HARD_CAP, "MAX_BURN_ITEMS_OUT_OF_RANGE"
            self.data.max_burn_batch_items = new_max

        @sp.entrypoint
        def set_max_redeem_quantity(self, new_max):
            """
            Cap redeem quantity per call. Range 1..MAX_REDEEM_QUANTITY_HARD_CAP.
            Only platform_wallet may call this.
            """
            sp.cast(new_max, sp.nat)
            assert sp.sender == self.data.platform_wallet, "NOT_PLATFORM_WALLET"
            assert new_max > 0, "MAX_REDEEM_QUANTITY_OUT_OF_RANGE"
            assert new_max <= MAX_REDEEM_QUANTITY_HARD_CAP, "MAX_REDEEM_QUANTITY_OUT_OF_RANGE"
            self.data.max_redeem_quantity = new_max

        @sp.entrypoint
        def set_grace_period(self, new_period):
            """
            Global grace window in seconds (GRACE_PERIOD_MIN..GRACE_PERIOD_MAX).
            Applies immediately to open campaigns. Only platform_wallet may call this.
            """
            sp.cast(new_period, sp.int)
            assert sp.sender == self.data.platform_wallet, "NOT_PLATFORM_WALLET"
            assert new_period >= GRACE_PERIOD_MIN, "GRACE_PERIOD_OUT_OF_RANGE"
            assert new_period <= GRACE_PERIOD_MAX, "GRACE_PERIOD_OUT_OF_RANGE"
            self.data.grace_period = new_period

        # ----------------------------------------------------------------
        # Entrypoint: propose_platform_wallet / accept_platform_wallet
        # (two-step transfer of the platform_wallet role: operator + treasury)
        # ----------------------------------------------------------------

        @sp.entrypoint
        def propose_platform_wallet(self, new_wallet):
            """
            Propose a new platform_wallet. The proposed address must call
            accept_platform_wallet() to confirm. Until confirmed, the current
            platform_wallet remains active. Only platform_wallet may call this.
            """
            sp.cast(new_wallet, sp.address)
            assert sp.sender == self.data.platform_wallet, "NOT_PLATFORM_WALLET"
            self.data.pending_platform_wallet = sp.Some(new_wallet)

        @sp.entrypoint
        def accept_platform_wallet(self):
            """
            Completes the two-step platform_wallet transfer. Must be called by
            the address previously set via propose_platform_wallet().
            """
            pending = self.data.pending_platform_wallet.unwrap_some(
                error="NO_PENDING_PLATFORM_WALLET"
            )
            assert sp.sender == pending, "NOT_PENDING_PLATFORM_WALLET"
            self.data.platform_wallet = pending
            self.data.pending_platform_wallet = None

        # ----------------------------------------------------------------
        # Entrypoint: set_community_wallet
        # ----------------------------------------------------------------

        @sp.entrypoint
        def set_community_wallet(self, new_wallet):
            """
            Update the community wallet address. Only platform_wallet may call this.
            """
            sp.cast(new_wallet, sp.address)
            assert sp.sender == self.data.platform_wallet, "NOT_PLATFORM_WALLET"
            self.data.community_wallet = new_wallet

        @sp.entrypoint
        def set_redeem_fee_split(self, params):
            """
            Set the redeem fee split used when the creator defines a custom fee > 0.
            params: record(community_per_thousand, creator_per_thousand, platform_per_thousand)
            Sum must equal 1000. Only platform_wallet may call this.
            """
            sp.cast(
                params,
                sp.record(
                    community_per_thousand=sp.nat,
                    creator_per_thousand=sp.nat,
                    platform_per_thousand=sp.nat,
                ),
            )
            assert sp.sender == self.data.platform_wallet, "NOT_PLATFORM_WALLET"
            assert (
                params.community_per_thousand
                + params.creator_per_thousand
                + params.platform_per_thousand
                == 1000
            ), "SPLIT_MUST_SUM_1000"
            self.data.redeem_split_community_per_thousand = params.community_per_thousand
            self.data.redeem_split_creator_per_thousand = params.creator_per_thousand
            self.data.redeem_split_platform_per_thousand = params.platform_per_thousand

        @sp.entrypoint
        def set_redeem_fee_default(self, new_min):
            """
            Set the minimum redeem fee applied when the creator chooses 0.
            new_min: mutez. Only platform_wallet may call this.
            """
            sp.cast(new_min, sp.mutez)
            assert sp.sender == self.data.platform_wallet, "NOT_PLATFORM_WALLET"
            self.data.redeem_fee_default = new_min

        @sp.entrypoint
        def set_redeem_min_fee_split(self, community_per_thousand):
            """
            Set the community share (per thousand) of the minimum redeem fee used
            when the creator chose 0; the rest goes to platform. Only platform_wallet.
            """
            sp.cast(community_per_thousand, sp.nat)
            assert sp.sender == self.data.platform_wallet, "NOT_PLATFORM_WALLET"
            assert community_per_thousand <= 1000, "INVALID_PERCENT"
            self.data.redeem_min_fee_community_per_thousand = (
                community_per_thousand
            )

        @sp.entrypoint
        def set_redeem_platform_surcharge(self, surcharge_per_thousand):
            """
            Set platform surcharge (per thousand of creator fee) when creator fee > 0.
            Applied once per redeem call (not multiplied by quantity). Only platform_wallet.
            Bound to 25.0% max (250 per-thousand).
            """
            sp.cast(surcharge_per_thousand, sp.nat)
            assert sp.sender == self.data.platform_wallet, "NOT_PLATFORM_WALLET"
            assert (
                surcharge_per_thousand
                <= MAX_REDEEM_PLATFORM_SURCHARGE_PER_THOUSAND
            ), "INVALID_PERCENT"
            self.data.redeem_platform_surcharge_per_thousand = surcharge_per_thousand

        # ----------------------------------------------------------------
        # Entrypoint: recover_tez
        # ----------------------------------------------------------------

        @sp.entrypoint
        def recover_tez(self):
            """
            Withdraw any tez stuck in the contract (e.g. from direct on-chain calls
            that sent excess tez). Sends the entire tez balance to platform_wallet.
            Only platform_wallet may call this.
            """
            assert sp.sender == self.data.platform_wallet, "NOT_PLATFORM_WALLET"
            balance = sp.balance
            assert balance > sp.mutez(0), "NO_EXCESS_TEZ"
            sp.send(self.data.platform_wallet, balance)

        # ----------------------------------------------------------------
        # Entrypoint: recover_tokens
        # ----------------------------------------------------------------

        @sp.entrypoint
        def recover_tokens(self, params):
            """
            Withdraw FA2 tokens stuck in the contract (e.g. sent by mistake).
            Use with care: tokens committed to active campaigns cannot be withdrawn.
            Only platform_wallet may call this.
            """
            sp.cast(params, t_recover_tokens_params)
            assert sp.sender == self.data.platform_wallet, "NOT_PLATFORM_WALLET"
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
        def get_max_create_burn_items(self):
            """Returns max burn_items length allowed on create_and_deposit."""
            return self.data.max_create_burn_items

        @sp.onchain_view
        def get_max_burn_batch_items(self):
            """Returns max burn_items length allowed on burn_batch."""
            return self.data.max_burn_batch_items

        @sp.onchain_view
        def get_max_redeem_quantity(self):
            """Returns max redeem quantity allowed per redeem call."""
            return self.data.max_redeem_quantity

        @sp.onchain_view
        def get_grace_period(self):
            """Returns the global grace period in seconds."""
            return self.data.grace_period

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
            return self.data.redeem_credits_by_user.get(key, default=sp.nat(0))

        @sp.onchain_view
        def get_next_campaign_id(self):
            """Returns the next campaign_id that will be assigned."""
            return self.data.next_campaign_id

        @sp.onchain_view
        def get_redeem_fee_split(self):
            """Returns (community, creator, platform) per thousand for the custom fee."""
            return sp.record(
                community=self.data.redeem_split_community_per_thousand,
                creator=self.data.redeem_split_creator_per_thousand,
                platform=self.data.redeem_split_platform_per_thousand,
            )

        @sp.onchain_view
        def get_redeem_fee_default(self):
            """Returns minimum redeem fee (mutez) when creator chooses 0."""
            return self.data.redeem_fee_default

        @sp.onchain_view
        def get_redeem_min_fee_split(self):
            """Returns community per thousand of the minimum fee (rest = platform)."""
            return self.data.redeem_min_fee_community_per_thousand

        @sp.onchain_view
        def get_redeem_platform_surcharge(self):
            """Returns platform surcharge per thousand of creator fee."""
            return self.data.redeem_platform_surcharge_per_thousand
