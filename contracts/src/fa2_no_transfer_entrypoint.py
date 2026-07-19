"""
Minimal placeholder contract without FA2 `%transfer`.

Used in tests so `sp.contract(t_transfer_params, ..., entrypoint="transfer").unwrap_some`
fails with INVALID_FA2_CONTRACT — mirrors using an incompatible Objkt contract address.
"""

import smartpy as sp


@sp.module
def fa2_no_transfer_entrypoint():
    class RewardPlaceholder(sp.Contract):
        """No transfer entrypoint — Factory reward pull fails."""

        def __init__(self):
            self.data.dummy = sp.nat(0)

        @sp.entrypoint
        def nop(self):
            """Keeps the contract deployable; not used by Factory."""
            pass
