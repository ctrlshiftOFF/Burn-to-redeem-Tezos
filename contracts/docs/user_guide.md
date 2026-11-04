# Burn-to-Redeem Tezos | User Documentation

Welcome to the **Burn-to-Redeem** platform for Tezos! This smart contract allows creators and artists to launch gamified campaigns where their community members can "burn" (destroy) specific NFTs to earn credits, which can then be used to "redeem" exclusive reward NFTs or tokens.

This document explains exactly how to interact with the protocol, both as a **Creator** and as a **User**.

---

## 🎨 For Creators

As a creator, your goal is to set up a campaign, deposit the rewards, and define the rules.

### 1. Creating a Campaign (`create_and_deposit`)
To start a campaign, you need to call the `create_and_deposit` entrypoint. You will define:
- Which tokens users need to burn (`burn_token_contract` and token IDs/amounts).
- Which token you are giving away (`reward_token_contract`, `reward_token_id`).
- The duration of the campaign (`start_time` and `end_time` are optional, but recommended).
- The `reward_deposit` (total amount of rewards you are locking in the contract).
- The `redeem_fee` (an optional fee in tez that users pay when claiming rewards).

> [!IMPORTANT]
> **Approval First!** Before calling `create_and_deposit`, you **must** approve the Factory contract to move your reward tokens using your FA2 contract's `update_operators` entrypoint.

### 2. Redeeming Fees
If you choose to charge a fee for users to redeem the rewards, you can set the `redeem_fee` parameter (in `mutez`):
- **Create-time guard:** `redeem_fee` must be either `0` or at least the current contract `redeem_fee_default` (`REDEEM_FEE_BELOW_DEFAULT` otherwise).
- **If `redeem_fee > 0`**: The fee will be split between you (the Creator), the Platform, and the Community Wallet.
- **If `redeem_fee = 0`**: You will not earn fees from redeems. However, the platform may still apply a small default fee to the user to cover maintenance (split only between Platform and Community).

### 3. Withdrawing Unused Rewards (`withdraw`)
If your campaign ends or you deposited more rewards than necessary, you can call `withdraw` at any time.
- The contract will return all **uncommitted** rewards to you. 
- *Uncommitted* means rewards that correspond to credits that haven't been earned yet. If a user has already burned a token but hasn't redeemed their reward yet, that reward is safely kept in the contract for them.

---

## 🎮 For Users (The Community)

As a user, you participate in campaigns to earn exclusive rewards by burning the tokens requested by the creator.

### 1. Burning Tokens (`burn_batch`)
To participate, you must first burn your tokens. 
Call the `burn_batch` entrypoint with the `campaign_id` and the specific token IDs you want to burn.

> [!WARNING]
> **Approval First!** Just like the creator, you **must** approve the Factory contract as an operator on your tokens via the FA2 `update_operators` entrypoint before you can burn them.

Burning tokens grants you **Credits** internally on the contract.

### 2. Redeeming Rewards (`redeem`)
Once you have enough credits, you can call the `redeem` entrypoint with the `campaign_id`. 
- You must attach the exact `redeem_fee` (in tez) defined by the campaign (you can view this in the campaign parameters).
- The contract will deduct your credits and transfer the reward token directly to your wallet.
- You can redeem multiple times as long as you have enough credits and the campaign hasn't exhausted its rewards.

---

## 🛠️ On-Chain Views (For dApps and Explorers)

Developers building interfaces for the platform can use the following standard Tezos On-Chain Views:
- `get_campaign(campaign_id)`: Returns all configuration data for a specific campaign.
- `get_redeem_credits(record(campaign_id, address))`: Checks how many unspent credits a specific user has in a campaign.
- `get_platform_fee()`: Returns the flat creation fee charged to creators.
- `get_next_campaign_id()`: Returns the ID that will be assigned to the next created campaign.

---

## 🛡️ Trust & Security Features

- **Double-Spend Protection**: Tokens are securely locked and accounted for at the exact moment of deposit.
- **Credit Protection**: Even if a creator decides to "withdraw" early, the protocol explicitly locks any rewards that users have already paid for via burns. Your credits are guaranteed.
- **Grace Period**: If a creator never withdraws their leftover rewards, they become claimable by the community treasury after a 3-day grace period following the campaign's end.
