"""
FA2 Test Token — Deployment compilation.

Outputs to contracts/output/fa2_deploy/ for use with Node deploy script
or octez-client. Admin in storage is a placeholder; replace with deployer
address when originating (see scripts/test-factory-shadownet.js).

Usage (from contracts/):
  SMARTPY_OUTPUT_DIR=./output python deploy/deploy_fa2.py
"""

import os
import sys

_contracts_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _contracts_root not in sys.path:
    sys.path.insert(0, _contracts_root)

if "SMARTPY_OUTPUT_DIR" not in os.environ:
    os.environ["SMARTPY_OUTPUT_DIR"] = os.path.join(_contracts_root, "output")

import smartpy as sp
from src.fa2_test_token import fa2_test


@sp.add_test()
def deploy_fa2():
    """Compile FA2 test token for deployment."""
    scenario = sp.test_scenario("fa2_deploy", fa2_test)
    # Placeholder admin; replace with deployer address when originating
    admin = sp.address("tz1burnburnburnburnburnburnburjAYjjX")
    token = fa2_test.FA2TestToken(admin)
    scenario += token
    scenario.h1("FA2 Test Token — Deployment Compilation")
    scenario.p("Replace admin in storage with deployer address when originating.")


if __name__ == "__main__":
    print("Run: cd contracts && SMARTPY_OUTPUT_DIR=./output python deploy/deploy_fa2.py")
    print("Output: contracts/output/fa2_deploy/")
