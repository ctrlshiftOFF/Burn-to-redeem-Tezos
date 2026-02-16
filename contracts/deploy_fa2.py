"""
FA2 Test Token — Deployment compilation.

Outputs to contracts/output/fa2_deploy/ for use with Node deploy script
or octez-client. Admin in storage is a placeholder; replace with deployer
address when originating (see scripts/test-factory-shadownet.js).

Usage:
  SMARTPY_OUTPUT_DIR=./output python contracts/deploy_fa2.py

On Windows, SmartPy typically runs only in WSL; use the same WSL environment
where you run deploy.py for the factory.
"""

import os
import sys

if "SMARTPY_OUTPUT_DIR" not in os.environ:
    os.environ["SMARTPY_OUTPUT_DIR"] = os.path.join(
        os.path.dirname(os.path.abspath(__file__)), "output"
    )

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import smartpy as sp
from fa2_test_token import fa2_test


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
    print("Run: SMARTPY_OUTPUT_DIR=./output python contracts/deploy_fa2.py")
    print("Output: contracts/output/fa2_deploy/")
