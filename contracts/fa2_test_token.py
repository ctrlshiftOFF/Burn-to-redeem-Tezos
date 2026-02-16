"""
FA2 Test Token — Minimal FA2 (TZIP-12) NFT contract for testing.

This contract is used ONLY for testing the Factory contract.
It implements the bare minimum of the FA2 standard:
- transfer
- balance_of
- update_operators
- mint (admin-only, for test setup)

Reference: https://docs.tezos.com/architecture/tokens/FA2
"""

import os
import smartpy as sp

# All test results go under contracts/tests/
if "SMARTPY_OUTPUT_DIR" not in os.environ:
    os.environ["SMARTPY_OUTPUT_DIR"] = os.path.join(
        os.path.dirname(os.path.abspath(__file__)), "tests"
    )


@sp.module
def fa2_test():
    # --------------- Types ---------------

    t_token_id: type = sp.nat
    t_balance: type = sp.nat

    t_transfer_tx: type = sp.record(
        to_=sp.address,
        token_id=t_token_id,
        amount=t_balance,
    )

    t_transfer_param: type = sp.record(
        from_=sp.address,
        txs=sp.list[t_transfer_tx],
    )

    t_transfer_params: type = sp.list[t_transfer_param]

    t_balance_of_request: type = sp.record(
        owner=sp.address,
        token_id=t_token_id,
    )

    t_balance_of_response: type = sp.record(
        request=t_balance_of_request,
        balance=t_balance,
    )

    t_balance_of_params: type = sp.record(
        requests=sp.list[t_balance_of_request],
        callback=sp.contract[sp.list[t_balance_of_response]],
    )

    t_operator_key: type = sp.record(
        owner=sp.address,
        operator=sp.address,
        token_id=t_token_id,
    )

    t_update_operator: type = sp.variant(
        add_operator=t_operator_key,
        remove_operator=t_operator_key,
    )

    t_update_operators_params: type = sp.list[t_update_operator]

    # Ledger: (owner, token_id) -> balance
    t_ledger_key: type = sp.pair[sp.address, t_token_id]

    # --------------- Contract ---------------

    class FA2TestToken(sp.Contract):
        """Minimal FA2 NFT token for testing purposes."""

        def __init__(self, admin):
            self.data.admin = admin
            self.data.ledger = sp.cast(
                sp.big_map(), sp.big_map[t_ledger_key, t_balance]
            )
            self.data.operators = sp.cast(
                sp.big_map(), sp.big_map[t_operator_key, sp.bool]
            )
            self.data.next_token_id = sp.nat(0)

        # ---- FA2 Entrypoints ----

        @sp.entrypoint
        def transfer(self, params):
            sp.cast(params, t_transfer_params)
            for transfer_item in params:
                from_ = transfer_item.from_
                for tx in transfer_item.txs:
                    assert (
                        sp.sender == from_
                        or self.data.operators.get(
                            sp.record(
                                owner=from_,
                                operator=sp.sender,
                                token_id=tx.token_id,
                            ),
                            default=False,
                        )
                    ), "FA2_NOT_OPERATOR"
                    from_key = (from_, tx.token_id)
                    to_key = (tx.to_, tx.token_id)
                    from_balance = self.data.ledger.get(
                        from_key, default=sp.nat(0)
                    )
                    assert from_balance >= tx.amount, "FA2_INSUFFICIENT_BALANCE"
                    self.data.ledger[from_key] = sp.as_nat(
                        from_balance - tx.amount
                    )
                    to_balance = self.data.ledger.get(
                        to_key, default=sp.nat(0)
                    )
                    self.data.ledger[to_key] = to_balance + tx.amount

        @sp.entrypoint
        def balance_of(self, params):
            sp.cast(params, t_balance_of_params)
            responses = []
            for req in params.requests:
                balance = self.data.ledger.get(
                    (req.owner, req.token_id), default=sp.nat(0)
                )
                responses.push(sp.record(request=req, balance=balance))
            sp.transfer(responses, sp.mutez(0), params.callback)

        @sp.entrypoint
        def update_operators(self, params):
            sp.cast(params, t_update_operators_params)
            for update in params:
                match update:
                    case add_operator(op):
                        assert sp.sender == op.owner, "FA2_NOT_OWNER"
                        self.data.operators[op] = True
                    case remove_operator(op):
                        assert sp.sender == op.owner, "FA2_NOT_OWNER"
                        del self.data.operators[op]

        # ---- Test helpers (not part of FA2) ----

        @sp.entrypoint
        def mint(self, to_, amount):
            """Mint new tokens. Admin only. Uses next_token_id."""
            assert sp.sender == self.data.admin, "NOT_ADMIN"
            token_id = self.data.next_token_id
            key = (to_, token_id)
            current = self.data.ledger.get(key, default=sp.nat(0))
            self.data.ledger[key] = current + amount
            self.data.next_token_id = token_id + sp.nat(1)

        @sp.entrypoint
        def mint_existing(self, to_, token_id, amount):
            """Mint more of an existing token_id. Admin only."""
            assert sp.sender == self.data.admin, "NOT_ADMIN"
            key = (to_, token_id)
            current = self.data.ledger.get(key, default=sp.nat(0))
            self.data.ledger[key] = current + amount

        # ---- Views ----

        @sp.onchain_view
        def get_balance(self, params):
            sp.cast(params, sp.record(owner=sp.address, token_id=t_token_id))
            return self.data.ledger.get(
                (params.owner, params.token_id), default=sp.nat(0)
            )


# --------------- Standalone test ---------------

@sp.add_test()
def test_fa2():
    scenario = sp.test_scenario("FA2TestToken", fa2_test)

    admin = sp.test_account("admin")
    alice = sp.test_account("alice")
    bob = sp.test_account("bob")

    token = fa2_test.FA2TestToken(admin.address)
    scenario += token

    # Mint token 0 to alice
    token.mint(to_=alice.address, amount=sp.nat(1), _sender=admin)
    scenario.verify(
        token.data.ledger[(alice.address, sp.nat(0))] == sp.nat(1)
    )

    # Transfer from alice to bob
    token.transfer(
        [
            sp.record(
                from_=alice.address,
                txs=[
                    sp.record(
                        to_=bob.address,
                        token_id=sp.nat(0),
                        amount=sp.nat(1),
                    )
                ],
            )
        ],
        _sender=alice,
    )
    scenario.verify(
        token.data.ledger[(alice.address, sp.nat(0))] == sp.nat(0)
    )
    scenario.verify(
        token.data.ledger[(bob.address, sp.nat(0))] == sp.nat(1)
    )

    # Operator transfer
    token.mint(to_=alice.address, amount=sp.nat(1), _sender=admin)
    token.update_operators(
        [
            sp.variant.add_operator(
                sp.record(
                    owner=alice.address,
                    operator=bob.address,
                    token_id=sp.nat(1),
                )
            )
        ],
        _sender=alice,
    )
    token.transfer(
        [
            sp.record(
                from_=alice.address,
                txs=[
                    sp.record(
                        to_=bob.address,
                        token_id=sp.nat(1),
                        amount=sp.nat(1),
                    )
                ],
            )
        ],
        _sender=bob,
    )
    scenario.verify(
        token.data.ledger[(bob.address, sp.nat(1))] == sp.nat(1)
    )

    # Unauthorized transfer fails
    token.mint(to_=alice.address, amount=sp.nat(1), _sender=admin)
    token.transfer(
        [
            sp.record(
                from_=alice.address,
                txs=[
                    sp.record(
                        to_=bob.address,
                        token_id=sp.nat(2),
                        amount=sp.nat(1),
                    )
                ],
            )
        ],
        _sender=bob,
        _valid=False,
        _exception="FA2_NOT_OPERATOR",
    )
