# Deploy on Shadownet — Guide

This document consolidates what is needed to **run the deploy** of the Burn-to-Redeem Factory contract on **Shadownet**, the recommended Tezos testnet.

---

## 1. What is Shadownet

- **Shadownet** is the **primary Tezos testnet** for application development: pre-production environment, as close as possible to Mainnet.
- You can get **test tez** via faucet (no cost).
- **Ghostnet is deprecated.** The legacy Ghostnet testnet is being retired; **do not** rely on it for new deployments or documentation — use **Shadownet** (RPC, explorer, faucet) instead. See [Testing on testnets](https://docs.tezos.com/developing/testnets) and [Teztnets](https://teztnets.com/) (deprecated networks listed separately).
- **Note:** As Shadownet is newer than Ghostnet, some wallets and tools may lag support; for contract development with octez-client and public RPC, the flow matches mainnet patterns.

Reference: [Tezos – Testing on testnets](https://docs.tezos.com/developing/testnets) and [Teztnets](https://teztnets.com/).

---

## 2. Shadownet resources (quick reference)

| Resource | URL / value |
|----------|-------------|
| **RPC (public)** | `https://rpc.shadownet.teztnets.com` |
| **Faucet** | https://faucet.shadownet.teztnets.com/ |
| **Explorer (TzKT)** | https://shadownet.tzkt.io/ |
| **Rolling Snapshot** | https://snapshots.tzinit.org/shadownet/rolling |
| **Network name** | `TEZOS_SHADOWNET_2025-08-07T20:00:00Z` |
| **Octez build (reference)** | `tezos/tezos:octez-v24.1-1` (see [teztnets.com/shadownet-about](https://teztnets.com/shadownet-about)) |

---

## 3. Prerequisites for deploy

1. **Python 3.10+** and **SmartPy for Tezos** — to compile the contract (see section 5). On **Windows** SmartPy is not supported; use **WSL (Ubuntu)** and `smartpy-tezos` (not the PyPI `smartpy`). See `.cursor/rules/contracts-wsl.mdc`.
2. **Node.js** and project dependencies (`npm install`) — for the recommended deploy script (Taquito + RPC forging).
3. **Key and tez on Shadownet:**
   - Get tez from the [Shadownet Faucet](https://faucet.shadownet.teztnets.com/) (enter your wallet address).
   - The secret key (edsk...) is used in the `.env` file by the Node script; see section 7.

**Alternative:** If you prefer **octez-client** instead of the Node script, you need the Octez suite (see [Tezos – How to get](https://tezos.gitlab.io/introduction/howtoget.html)) or Docker; see sections 8–9.

---

## 4. Deploy flow (summary)

**Recommended method (Node.js):**

1. **Compile** the contract (SmartPy) → produces `contracts/output/factory_deploy/step_001_cont_0_contract.json` and `step_001_cont_0_storage.json`.
2. **Get tez** on Shadownet via [faucet](https://faucet.shadownet.teztnets.com/).
3. Create **`.env`** at repo root from `.env.example` and set `DEPLOYER_PRIVATE_KEY=edsk...`.
4. From project root: **`npm run deploy:factory`**. The script uses RPC forging (compatible with Shadownet protocol 024) and prints the KT1... address after confirmation.

**Alternative (octez-client):** Compile → get tez → import key in octez-client → originate with `.tz` files (sections 8–9).

---

## 5. Compile the contract

From the repository directory:

```bash
cd contracts
```

Set output directory and compile in **WSL Ubuntu**:

```bash
export SMARTPY_OUTPUT_DIR=./output
python3 deploy/deploy_factory.py
```

From Windows, invoke WSL explicitly:

```powershell
wsl -d Ubuntu-24.04 -- bash -lc "cd /mnt/c/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts && SMARTPY_OUTPUT_DIR=./output python3 deploy/deploy_factory.py"
```

Expected output:

- `contracts/output/factory_deploy/step_001_cont_0_contract.tz` and `step_001_cont_0_contract.json` — contract code.
- `contracts/output/factory_deploy/step_001_cont_0_storage.tz` and `step_001_cont_0_storage.json` — initial storage.

The Node deploy script (section 10) uses the **JSON** files; octez-client (sections 8–9) uses the `.tz` files.

The script `deploy/deploy_factory.py` uses the `src.factory` module and config in `deploy/config.py` (platform_wallet, platform_fee, community_wallet).

---

## 6. Get tez on Shadownet

1. Open https://faucet.shadownet.teztnets.com/
2. Enter the **tz1...** (or tz2/tz3) address of the account that will sign the deploy.
3. Request tez; wait for the transaction to be included on the network.

---

## 7. Where to get the secret key (for the deploy script)

The **secret key** is for the **same account** whose address you used in the faucet (the one with the tez). The expected format is **unencrypted**, e.g. `edsk...` (ed25519) or another prefix depending on account type.

**Depends on the wallet you use:**

| Wallet | How to get the key |
|--------|--------------------|
| **Temple Wallet** (browser) | Account settings → **Export private key** / **Reveal secret key**. Copy the key (edsk...). |
| **Kukai** | Log in → **Settings** → **Export private key** (reveals secret key). |
| **Umami** | Account settings → option to export/reveal private key. |
| **Others (Beacon)** | Beacon only connects to a wallet; the key lives **in that wallet** (Temple, Kukai, etc.). Open that extension/app and export the key from there. |

**Security:**

- The secret key controls all funds for that account. **Never share it; do not paste it in chats or store it in repositories.**
- For testnet deploy you can use a **test-only** account (create a new account in Temple/Kukai, request tez from the faucet, and use that key only in the script).

**Format:** The script expects an **unencrypted** key (e.g. `edsk2...` or `edsk3...`). If the wallet exports an encrypted format with passphrase, you must decrypt it first (e.g. with `octez-client import secret key` then export, or use a “Reveal”/“Export unencrypted” option if the wallet has one).

---

## 8. Configure octez-client for Shadownet

Always use the **Shadownet endpoint** so you do not mix with Mainnet or other networks.

**Import secret key** (replace `mykey` and `<your_key>`):

```bash
octez-client --endpoint https://rpc.shadownet.teztnets.com import secret key mykey unencrypted:<your_key>
```

Or, if the key is in a file:

```bash
octez-client --endpoint https://rpc.shadownet.teztnets.com import secret key mykey file:path/to/key.json
```

**Check balance:**

```bash
octez-client --endpoint https://rpc.shadownet.teztnets.com get balance for mykey
```

---

## 9. Originate the contract

From the `contracts/` directory (where the `output/` folder is):

**Linux/macOS (bash):**

```bash
octez-client --endpoint https://rpc.shadownet.teztnets.com \
  originate contract BurnToRedeemFactory \
  transferring 0 from mykey \
  running output/factory_deploy/step_001_cont_0_contract.tz \
  --init "$(cat output/factory_deploy/step_001_cont_0_storage.tz)" \
  --burn-cap 5
```

**Windows (PowerShell):** `$(cat ...)` does not exist; you must pass the storage content another way. Example reading the file:

```powershell
$storage = Get-Content -Path "output\factory_deploy\step_001_cont_0_storage.tz" -Raw
octez-client --endpoint https://rpc.shadownet.teztnets.com `
  originate contract BurnToRedeemFactory `
  transferring 0 from mykey `
  running output/factory_deploy/step_001_cont_0_contract.tz `
  --init $storage `
  --burn-cap 5
```

- **Burn-cap:** 5 is typical for a contract of this size; the client may suggest a value if insufficient.
- **Result:** the command output shows the **KT1...** address of the originated contract. Save that address.

---

## 10. Deploy with Node.js (Taquito) — recommended method

The script `scripts/deploy-factory.js` uses **Taquito** and **RPC forging**: the Shadownet node forges the operation (serialization compatible with protocol 024); the script only signs and injects. This avoids the `invalid_signature` error that can occur with Taquito’s local forger on newer networks.

**Steps:**

1. **Compile** the contract (section 5). You need the JSON files in `contracts/output/factory_deploy/`:
   - `step_001_cont_0_contract.json`
   - `step_001_cont_0_storage.json`

2. **Get tez** on Shadownet (faucet, section 6).

3. **Configure `.env`** at repository root:
   ```bash
   # Linux/macOS
   cp .env.example .env
   # Windows (PowerShell)
   Copy-Item .env.example .env
   ```
   Edit `.env` and set:
   - `TEZOS_RPC_URL=https://rpc.shadownet.teztnets.com` (may already be in the example)
   - `DEPLOYER_PRIVATE_KEY=edsk...` (secret key of the account with tez; see section 7)

4. **Run the deploy** (from project root):
   ```bash
   npm run deploy:factory
   ```
   The script loads variables from `.env`, forges the operation via RPC, signs and injects. At the end it prints the **contract address** (KT1...) and the app variables (`NEXT_PUBLIC_FACTORY_ADDRESS`, `NEXT_PUBLIC_TEZOS_RPC_URL`).

---

## 11. After deploy (save address and configure app)

- **Save the factory address (KT1...)** — use it in the app as `NEXT_PUBLIC_FACTORY_ADDRESS`. If you deploy a **new** factory after a breaking storage or entrypoint change (for example a new `redeem` argument layout), update this variable to the new KT1; campaigns created on the previous factory remain on that contract.
- **Configure the app** for Shadownet:
  - `NEXT_PUBLIC_FACTORY_ADDRESS=<KT1 factory address>`
  - `NEXT_PUBLIC_TEZOS_RPC_URL=https://rpc.shadownet.teztnets.com`
  - Beacon (or other wallet) must be configured for **Shadownet** (check wallet support).
- **Shadownet explorer:** https://shadownet.tzkt.io/ — search for the KT1... address to see the contract, storage and operations.

**Example (reference deploy):** Factory on Shadownet (AR-1/AR-2 + ADR-007 ABI, 2026-07-28): `KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW`. Explorer: https://shadownet.tzkt.io/KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW. Prior reference KT1 (`KT19scHPrWx6wXaM1kdFkoFV5qx5BxL4PLcC`) remains historical. Platform fee can be set with the script `scripts/set-platform-fee.js` (e.g. 5 tez = 5000000 mutez).

---

## 12. Test the contract (e2e on Shadownet)

To validate the factory after deploy (create campaign → burn → redeem):

1. **Compile the FA2 test token** (in **WSL**, where SmartPy runs):
   ```bash
   cd contracts && SMARTPY_OUTPUT_DIR=./output python3 deploy/deploy_fa2.py
   ```
   Produces `contracts/output/fa2_deploy/step_001_cont_0_contract.json` and `step_001_cont_0_storage.json`.

2. **Configure `.env`** with the factory address (`NEXT_PUBLIC_FACTORY_ADDRESS=KT1...`) and the same key that has tez (`DEPLOYER_PRIVATE_KEY`).

3. **Run the e2e test** (from project root):
   ```bash
   npm run test:factory
   ```
   The script uses **create_and_deposit** (atomic creation with reward deposit). If the script still refers to `create_campaign` + `deposit_reward`, it should be updated to the single entrypoint `create_and_deposit`. For `invalid_signature` or `gas_limit_too_high`, see section 10 (Taquito / protocol 024).

Detailed guide: [Test the factory on Shadownet](test-factory-shadownet.md).

---

## 13. References in the repository

- **Compilation and deploy:** `contracts/README.md` (Compiling for Deployment, Deploy via Node, Deploying to Testnet).
- **Node deploy script:** `scripts/deploy-factory.js`.
- **E2E test script:** `scripts/test-factory-shadownet.js`.
- **Compilation scripts:** `contracts/deploy/deploy_factory.py` (factory), `contracts/deploy/deploy_fa2.py` (test token).
- **Contract specification:** [docs/architecture/contracts/factory-spec.md](../architecture/contracts/factory-spec.md).
- **Roadmap Phase 1:** [docs/architecture/roadmap/phase-1.md](../architecture/roadmap/phase-1.md).
- **External references (testnets):** [docs/resources/references.md](../resources/references.md).

---

## 14. Known network issues (Shadownet)

**As of ~2026-07-17:** Shadownet intermittently **stopped advancing / confirming** blocks via the public Teztnets view. Effects observed in this project:

| Effect | Notes |
|--------|--------|
| Factory redeploy timeout | Operation injected but never confirmed (ADR-007 rename deploy) |
| Wallet ops fail | Stale branch / `async_injection_failed` / WalletConnect “Proposal expired” |
| B4 analytics verify blocked | Cannot create → redeem → Status check with distinct wallets |

**As of 2026-07-20:** the chain can advance on alternate public tips while **`https://rpc.shadownet.teztnets.com` remains on a stale head**. Before on-chain work:

1. Compare `/chains/main/blocks/head/header` on candidates — require `chain_id` `NetXsqzbfFenSTS` and a recent `timestamp`.
2. Prefer **`https://rpc.tzkt.io/shadownet`** for browser / Vercel / Temple when Teztnets lags (same tip in `NEXT_PUBLIC_TEZOS_RPC_URL` and `TEZOS_RPC_URL`).
3. `https://tezos-shadownet.octez.io` may show a live tip for scripts, but is often **CORS-blocked** from the browser (not a drop-in for the dApp).
4. Still check [status.teztnets.com](https://status.teztnets.com/), but do not treat a red card alone as “chain dead” without comparing heads.

Related: [campaign-revenue-analytics.md](../updates/campaign-revenue-analytics.md) §14.2, [v1-production-scope.md](../updates/v1-production-scope.md), [mobile-strategy.md](../updates/mobile-strategy.md) §9 (wallet / RPC align).

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-07-20*
