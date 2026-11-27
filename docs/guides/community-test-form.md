# Community test form — Burn to Redeem (Shadownet)

**Status:** In progress — open test round on Shadownet. The app under test uses Factory `KT19fWVnFfCWg78N4pQnTAfY1Dd9BAssfqHr`. The July 2026 round used `KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW`; campaigns on that contract are not this build.
**Audience:** external testers (friends, community). No coding required.
**Feeds:** the E2E item in [production-review exit criteria](../production-review/README.md#production-exit-criteria) and [session 06 release gate](../production-review/session-06-release-gate.md).

---

## 0. Read this first

**This is a testnet.** Everything runs on **Tezos Shadownet**. The tez is free, the NFTs are worthless test tokens, and nothing here touches real money or real collections. Still: **never paste a private key or seed phrase anywhere**, and use a **fresh wallet** if you prefer.

**Burning is permanent.** When you burn a token in a campaign it is gone — even on testnet. That is the product working correctly, not a bug.

**Time needed**

| Track | Who | Time |
|-------|-----|------|
| Track 1 — Player | everyone | 20–40 min |
| Track 2 — Creator | everyone | 30–60 min |
| Track 3 — Platform admin | host only | 20 min |

Everyone does **both Track 1 and Track 2** — you mint your own test collection (§1.3), so you are not waiting on anyone. Track 3 only works for the wallet that owns the Factory.

**Do Track 2 before Track 1.** Creating your collection and campaign is what gives you tokens to burn afterwards. Then pair up with another tester (§1.4) — burning in *someone else's* campaign is the most valuable part of this round.

---

## 1. Setup

### 1.1 Wallet

| # | Step | Notes |
|---|------|-------|
| 1 | Install **Temple Wallet** (browser extension or mobile app) | Temple is the wallet verified on this build. Kukai/Umami may work but are untested. |
| 2 | Create a wallet (or use an existing testnet one) | Never reuse a wallet that holds real assets. |
| 3 | Add **Shadownet** as a custom network | RPC: `https://rpc.tzkt.io/shadownet` |
| 4 | Switch the wallet to Shadownet before opening the app | The most common cause of weird errors is being on Mainnet/Ghostnet. |

### 1.2 Free tez

Go to https://faucet.shadownet.teztnets.com/ and request tez for your address.

You need tez to pay: campaign creation fee (Track 2), redeem fee (per redeem call), and gas. Ask for a generous amount — creating and redeeming several times adds up.

### 1.3 Mint your own test NFTs on Objkt Shadownet

You create your own collection — nobody sends you tokens. Objkt runs a Shadownet instance that works like the real thing.

| # | Step | Notes |
|---|------|-------|
| 1 | Open [Objkt Shadownet](https://shadownet.objkt.com/) and connect the same Temple wallet | Wallet must be on Shadownet |
| 2 | Create a collection | Any name; this becomes your burn collection |
| 3 | Mint **several tokens with several editions each** | See the warning below — this matters a lot |
| 4 | Mint (or reuse) a **reward** token with multiple editions | Can be in the same collection or a second one |
| 5 | Confirm the tokens show up in your wallet | Also visible at https://shadownet.tzkt.io/ under your address |

**Do not mint 1/1s.** A collection of single-edition NFTs will block most of this form:

- **Burn side:** a campaign requires N editions of a token per burn. With one edition you can burn exactly once — no repeat burns, no per-wallet cap test (`G22`), no batch redeem (`I01`–`I09`), no over-burn warning (`G16`).
- **Reward side:** the reward deposit must be a multiple of the editions-per-redeem, so a 1/1 reward means a deposit of 1 — the campaign empties on the first redeem and immediately goes Depleted/Closed before you can test anything else.

**Suggested amounts:** ~10 tokens × ~10 editions for burning, plus a reward token with 10+ editions. More is fine.

Record your setup here:

| Item | Value |
|------|-------|
| Burn collection (KT1…) | |
| Token ids + editions minted | |
| Reward collection + token id | |
| Reward editions minted | |

If the app shows an empty collection list while the explorer clearly shows the tokens in your wallet, stop and report it as `SETUP` — the app reads collections through the Objkt Shadownet indexer, which can lag right after minting. Wait a few minutes and retry before reporting.

### 1.4 Pair up with another tester

Half the interesting bugs only appear when **the person burning is not the person who created the campaign**. Solo testing never reaches those paths.

So after you have your own campaign running, swap with a partner:

| # | Step |
|---|------|
| 1 | Agree on a partner and exchange `tz1…` addresses |
| 2 | Send them a handful of editions from **your** burn collection (Objkt transfer, or your wallet's send function) |
| 3 | They send you editions from **their** burn collection |
| 4 | Each of you burns and redeems in the **other person's** campaign |
| 5 | While your partner still holds unspent credits on your campaign, close it (`M05`–`M07`) and have them try to redeem (`M12`) |

These cases cannot be marked Pass from solo testing: **`G22`** (per-wallet redeem cap), **`M10`** (only the creator may close a campaign), **`M12`** (redeeming during the post-close grace window), **`M13`** (how a closed campaign looks to a non-creator). Mark them **B** if you had no partner.

Record your partner:

| Item | Value |
|------|-------|
| Partner handle | |
| Their campaign URL you tested | |
| Your campaign URL they tested | |

### 1.5 Useful links

| Resource | URL |
|----------|-----|
| App (test build) | _host fills in_ |
| Objkt Shadownet (mint your collection) | https://shadownet.objkt.com/ |
| Block explorer | https://shadownet.tzkt.io/ |
| Factory contract | https://shadownet.tzkt.io/KT19fWVnFfCWg78N4pQnTAfY1Dd9BAssfqHr |
| Network status | https://status.teztnets.com/ |
| Faucet | https://faucet.shadownet.teztnets.com/ |

---

## 2. Your tester profile (fill once)

| Field | Your answer |
|-------|-------------|
| Name / handle | |
| Date tested | |
| Wallet address (tz1…) | |
| Wallet app + version | |
| Device | e.g. MacBook Air M2 / iPhone 13 / Samsung S22 |
| OS + version | |
| Browser + version | |
| Screen size (or "phone") | |
| Devices you can test | ☐ Desktop ☐ Phone ☐ Both |
| Connection | wifi / 4G / 5G |
| Tracks completed | ☐ 1 Player ☐ 2 Creator ☐ 3 Admin |
| Paired with another tester? | ☐ Yes (partner: ______) ☐ No — solo only |

---

## 3. How to fill in results

For every test case write one letter in the **R** column:

| Letter | Meaning |
|--------|---------|
| **P** | Pass — behaved as described in *Expected* |
| **F** | Fail — did something else (→ log it in §22) |
| **B** | Blocked — could not test (missing tokens, network down, previous step failed) |
| **S** | Skipped — not applicable to your device/track |

Every **F** needs a row in the [bug log](#22-bug-log). Screenshots or a short screen recording are worth more than a paragraph. If you can, open the browser console (F12 → Console) and copy any red errors.

If you have a computer and a phone, run the player track on each. On a fail, write **Phone** or **Desktop** in the bug log.

---

## 4. Expected behaviors — do NOT report these as bugs

These are deliberate design decisions. Reporting them costs us triage time.

| Behavior | Why |
|----------|-----|
| Credits expire the moment a campaign's **end time** passes — you cannot redeem after that | By design (F-1 / AR-4). The grace period only lets the creator clean up, it does not extend redeeming. |
| The **creator can close a campaign early**, before the end time | By design (AR-3). |
| Leftover credits smaller than one full reward cost can never be redeemed | Integer math, by design. |
| Burning **fewer editions than required** for a token earns 0 credits for that token | By design — partial burns do not round up. |
| The **redeem fee is charged once per transaction**, not per reward unit | By design — batching several rewards in one redeem is cheaper. |
| Burning asks for **two wallet signatures** (approve, then burn) | FA2 requires an operator approval before the Factory can move your tokens. |
| Campaign URLs look like `/burn/my-campaign-id42` — the `-id42` is appended automatically | On-chain slug format. |
| Shadownet can be **slow or stall**; transactions sometimes take a long time to confirm | Testnet. Check https://status.teztnets.com/ before blaming the app. |
| NFT images may be missing or show a placeholder | Test tokens often have no proper metadata. |
| The whole UI is styled as an old terminal / LCD machine | Intentional. Feedback on it is welcome in §15, but it is not a bug. |
| On a phone, Burn / Redeem and Connect are **square**. On a computer, the power and burn knobs stay **round** | Intentional. Same product, two layouts. |

### Known open issue — please report this

On a **phone**, burn or redeem can make the wallet say the contract does not exist (`contract.non_existing_contract`). That is **not** expected. On a **computer**, the same wallet and the same campaign should succeed.

If you hit it, log a fail. Write whether it was burn or redeem, Phone or Desktop, and paste the wallet message. The cause is still unknown.

---

## 5. Block A — Wallet and connection

| ID | What to do | Expected | R |
|----|------------|----------|---|
| A01 | Open the app URL with the wallet **locked** | Page loads; terminal boots; you are prompted to connect | |
| A02 | Connect the wallet | Wallet popup appears, then terminal shows `CONNECTION ESTABLISHED` and your address `tz1…` | |
| A03 | Connect, then **reject** the request in the wallet | Clear message that the connection was cancelled; no fake "connected" state | |
| A04 | Reload the page while connected | Session is restored — you are still connected, no second popup | |
| A05 | Disconnect from the app | Wallet-related UI resets to the disconnected state | |
| A06 | Disconnect, then reconnect immediately | Works without a page reload | |
| A07 | Switch the wallet to **Mainnet** and try any action | You get a readable network error — not a silent failure or a stuck spinner | |
| A08 | Switch back to Shadownet and retry | Works again | |
| A09 | Connect from a **second browser/profile** with a different wallet | Both sessions work independently, no address mix-up | |
| A10 | Click connect twice quickly | No duplicate popups; app says a connection is already in progress | |

Notes:

---

## 6. Block B — Landing terminal (desktop)

Run on a screen **1024px wide or larger**.

| ID | What to do | Expected | R |
|----|------------|----------|---|
| B01 | Open `/` | Boot sequence plays (`STARTING SYSTEM…`, `VERIFYING HARDWARE…`, `BURN TO REDEEM SYSTEM READY`) | |
| B02 | Read the boot text | No typos, no placeholder text, no Portuguese strings | |
| B03 | Look at the three panels | Layout is not clipped; nothing overlaps at your window size | |
| B04 | Toggle **power off** | Screen powers down and the wallet is disconnected | |
| B05 | Toggle **power on** again | Boots again cleanly | |
| B06 | Resize the window from wide to narrow and back | Layout switches between desktop and mobile without breaking or freezing | |
| B07 | Click directly on the terminal prompt | Cursor focuses the prompt | |
| B08 | Type a letter **without clicking first** | The character lands in the prompt (keyboard capture works) | |
| B09 | Press **Backspace** | Deletes the last character | |
| B10 | Press **Enter** on an empty prompt | Nothing breaks; no error spam | |
| B11 | Click the **DEPLOY** button in the toolbar | Asks for confirmation, then goes to the create wizard | |
| B12 | Click the **INDEX** button | Asks for confirmation, then goes to `/campaigns` | |
| B13 | Zoom the browser to 150% and 200% | Text stays readable; nothing important is cut off | |
| B14 | Zoom to 50% | No absurd stretching or blank areas | |

Notes:

---

## 7. Block C — Terminal commands

Type each command at the prompt and press Enter. Commands are case-insensitive — try a few in UPPERCASE too.

| ID | Command | Expected | R |
|----|---------|----------|---|
| C01 | `help` | Lists the available commands | |
| C02 | `tutorial` | Prints a step-by-step walkthrough | |
| C03 | `guide` | Suggests the next sensible step for your current state | |
| C04 | `next` | Same as `guide` | |
| C05 | `status` | Prints a session snapshot (wallet, campaign, factory address) | |
| C06 | `status refresh` | Re-reads on-chain data and prints an updated status | |
| C07 | `connect` while already connected | Says the wallet is already connected | |
| C08 | `deploy` then `y` | Navigates to the create wizard | |
| C09 | `deploy` then `n` | Stays put and prints `Cancelled` | |
| C10 | `create` | Same behavior as `deploy` | |
| C11 | `index` then `y` | Navigates to `/campaigns` | |
| C12 | `campaigns` | Same behavior as `index` | |
| C13 | `exit` then `y` | Powers the system off | |
| C14 | `bananas` (nonsense) | `Unknown command: bananas` — no crash | |
| C15 | Empty Enter three times | No error spam, no broken layout | |
| C16 | `HELP` in caps | Works the same as lowercase | |
| C17 | `burn` with nothing selected | Tells you to confirm a selection first — does not start a transaction | |
| C18 | `batch` on the landing page (no campaign) | `ERROR: BATCH only works on a campaign` | |
| C19 | `redeem` with 0 credits | Explains you have no credits; no transaction is sent | |
| C20 | Type a command, then `n` to a pending question, then a new command | Prompt recovers cleanly, no stuck confirmation state | |
| C21 | Very long garbage string (100+ chars) | Handled gracefully, no layout break | |
| C22 | Paste text with emoji / accents into the prompt | Handled gracefully | |

Notes:

---

## 8. Block D — Mobile

Run on a real phone (not just a resized desktop window) if you can.

Home (`/`) and a campaign (`/burn/…`) use this **same** terminal. On a computer, three panels and round knobs are correct — that is not a bug. If you can, do this block, then run burn and redeem (blocks G and H) on the phone as well.

| ID | What to do | Expected | R |
|----|------------|----------|---|
| D01 | Open the app on your phone | One column, not three panels. Burn and Redeem are square tabs, not pills. DEPLOY, INDEX, BATCH, STATUS, and GUIDE are text on a darker green band glued to the bottom of the activity window — one panel, not floating chips | |
| D02 | Connect the wallet | Temple opens, and you come back to the browser connected | |
| D03 | Return to the browser after signing | Session is intact, not reset | |
| D04 | Tap **DEPLOY** on the activity band | Asks for confirmation before navigating | |
| D05 | Tap **INDEX** on the activity band | Asks for confirmation before navigating | |
| D06 | Tap **STATUS** | Status text is readable, left-aligned, inside the activity window | |
| D07 | Tap **GUIDE** | Shows the next step inside that same window | |
| D08 | Tap **BATCH** with no credits | The label is dimmed or explains why it cannot be used | |
| D09 | Try to scroll the page | The phone page stays fixed. The activity log scrolls inside its own window when the text is taller. No horizontal scrolling. Connect stays at the bottom and does not cover the module | |
| D10 | Rotate to landscape and back | Layout adapts without losing your place | |
| D11 | Check every tap target (activity band, buttons, token cards) | Comfortable to tap; you don't hit the wrong one | |
| D12 | Open a bottom sheet / dialog and dismiss it | Opens and closes cleanly; page behind does not jump | |
| D13 | Lock the phone mid-flow, unlock, return | App recovers without a hard reset | |
| D14 | Try on mobile Safari **and** mobile Chrome | Both work; note any difference | |
| D15 | Test on 4G/5G instead of wifi | Loads in reasonable time; loading states are visible, not blank screens | |
| D16 | Look at the bottom window with the terminal **off**, then **on** | It keeps the same size. It does not shrink to fit the text | |
| D17 | Look at the title, Connect, and the menu on home and on a campaign | The title sits flush under the menu. Connect is a square bar fixed to the bottom edge on both pages. Power off is in the menu, not a round knob | |
| D18 | Look at the top and bottom of home and of a campaign | No dark fade behind the menu and no fade above Connect | |
| D19 | On a campaign, drag inside the burn images, then tap **Redeem**. Drag there, then tap **Burn** | The drag does not stick. Each step moves on its own | |
| D20 | Open burn **selection** on a campaign | The green panel is full width. A status line sits at the top. Images are three across, with gaps and borders | |
| D21 | Continue to burn **confirm** | One square image, centered. If the token is a GIF, it animates. This step is not the three-across grid | |
| D22 | Open **Redeem** | Content is centered. The page does not scroll. The preview is a square. Credits, cost, and how many are left sit in a bar at the top | |

Notes:

---

## 9. Block E — Campaigns index

| ID | What to do | Expected | R |
|----|------------|----------|---|
| E01 | Open `/campaigns` **disconnected** | Page loads; Active tab is visible | |
| E02 | Look at the **Active** tab | Shows only Live and Scheduled campaigns | |
| E03 | Open the **Yours** tab disconnected | Prompts you to connect — does not error out | |
| E04 | Connect, then open **Yours** | Shows only campaigns you created (empty state if none) | |
| E05 | Open `/campaigns?tab=yours` directly | Lands on the Yours tab | |
| E06 | Open `/campaigns?tab=nonsense` | Falls back to Active without crashing | |
| E07 | Open `/my-campaigns` | Redirects to `/campaigns` | |
| E08 | Check reward images and names on the cards | Images or a placeholder — never a broken-image icon or blank card | |
| E09 | Click a campaign card | Opens that campaign's page | |
| E10 | Reload the page | Same list; no duplicated cards | |
| E11 | With zero campaigns on the network | Friendly empty state, not an error | |
| E12 | Open the **Status** panel on one of your own campaigns | Shows revenue/stats, or a clear error if the indexer is unavailable | |
| E13 | Open the **History** tab, or `/campaigns?tab=history` | Lists Grace and Closed campaigns. Live and Scheduled stay on Active. Friendly empty state if none | |

Notes:

---

## 10. Block F — Campaign page

Use a campaign URL from the host, e.g. `/burn/<slug>-id<N>`.

| ID | What to do | Expected | R |
|----|------------|----------|---|
| F01 | Open the campaign link | Campaign loads with name, reward, burn requirements | |
| F02 | Open the same campaign by **numeric id** (`/burn/12`) | Loads the same campaign | |
| F03 | Open a nonexistent slug (`/burn/does-not-exist-id999`) | Clear `Campaign "…" not found.` message, not a blank page | |
| F04 | Open a malformed URL (`/burn/!!!`) | Handled gracefully | |
| F05 | Check the displayed burn requirements against the explorer | Numbers match the contract | |
| F06 | Check the reward per redeem and the credits per redeem | Match the contract | |
| F07 | Check remaining reward stock | Matches the on-chain reward balance | |
| F08 | Check the campaign status label (Live/Scheduled/Grace/Depleted/Closed) | Matches reality | |
| F09 | Reload while the page is loading | No stuck spinner; page recovers | |
| F10 | Open the campaign with the wallet disconnected | You can read everything; burn/redeem prompt you to connect | |
| F11 | Share the link to another device and open it | Works from a cold start | |
| F12 | Campaign with a very long name | Name wraps or truncates cleanly, no layout break | |

Notes:

---

## 11. Block G — Burn flow

You need editions of the campaign's burn collection. Run this block **twice** if you can: once on your own campaign, once on your partner's (§1.4). Note which run each result came from.

| ID | What to do | Expected | R |
|----|------------|----------|---|
| G01 | Connect on a live campaign | Terminal reports how many of your tokens are eligible (`N TOKEN(S) AVAILABLE TO BURN`) | |
| G02 | Connect with **no** matching tokens | Says nothing is eligible — does not offer to burn | |
| G03 | Select one token | Selection is visible; credits preview updates | |
| G04 | Deselect it | Selection clears correctly | |
| G05 | Select several tokens | Credit total adds up correctly | |
| G06 | Set a quantity **below** the required burn amount for a token | Warns you that this token earns nothing (`TOKEN #X NEEDS N EDITIONS`) | |
| G07 | Set a quantity **above** what you own | You cannot exceed your balance | |
| G08 | Try to press BURN **without confirming** the selection | `CONFIRM YOUR SELECTION FIRST` | |
| G09 | Press CONTINUE to reach the confirm step | Confirm carousel/summary shows exactly what you selected | |
| G10 | Go **back** from confirm to selection | Your selection is preserved | |
| G11 | Confirm and burn | Wallet asks to **approve** (operator), then to **burn** | |
| G12 | Approve both signatures | Terminal reports success; your credits increase; token balance decreases | |
| G13 | Verify the burn on the explorer | Tokens went to the burn address; a `TokensBurned` event exists | |
| G14 | **Reject** the first (approve) signature | Clear message; no partial state; you can retry | |
| G15 | **Reject** the second (burn) signature | Clear message; approval alone did not consume anything | |
| G16 | Burn a selection that earns **more credits than you can redeem** | Over-burn warning appears before signing, with PROCEED / CANCEL | |
| G17 | Cancel at the over-burn warning | Nothing is burned | |
| G18 | Try to select more than the batch limit (20 tokens) | Blocked with a clear cap message | |
| G19 | Burn on a **Scheduled** campaign (not started) | Blocked with a clear "not started" message | |
| G20 | Burn on a **Closed** campaign | Blocked with a clear "closed/ended" message | |
| G21 | Burn on a campaign with **no reward stock left** | Blocked (`NO REWARD AVAILABLE`) — you are not allowed to burn for nothing | |
| G22 | Burn when you are already at your per-wallet redeem cap | Blocked before signing, not after burning | |
| G23 | Burn with almost no tez in the wallet | Readable "not enough tez" message | |
| G24 | Refresh the page right after a successful burn | Credits persist (they are on-chain) | |

Notes:

---

## 12. Block H — Redeem flow

| ID | What to do | Expected | R |
|----|------------|----------|---|
| H01 | Look at the redeem panel with 0 credits | Tells you how many more credits you need | |
| H02 | Earn exactly enough credits for 1 reward | Redeem becomes available | |
| H03 | Read the fee shown | Matches the campaign's redeem fee (or `NO FEE`) | |
| H04 | Press REDEEM | Confirmation dialog shows the fee before signing | |
| H05 | Cancel the confirmation | `REDEEM CANCELLED`; nothing spent | |
| H06 | Confirm and sign | Reward NFT arrives in your wallet; credits decrease | |
| H07 | Verify on the explorer | `Redeemed` event; reward transferred; fee paid | |
| H08 | Reject the signature in the wallet | Clear message; credits unchanged | |
| H09 | Redeem again with leftover credits below the threshold | Blocked with a clear "need more credits" message | |
| H10 | Redeem until the reward stock is exhausted | Campaign shows as Depleted; further redeems blocked (`Rewards sold out`) | |
| H11 | Redeem past your per-wallet cap | Blocked with `Redeem limit reached for this wallet` | |
| H12 | Redeem with insufficient tez for the fee | Readable "not enough tez" message | |
| H13 | Redeem on a campaign whose end time just passed | Blocked — credits are forfeit (expected, see §4) | |
| H14 | Redeem twice quickly (double-click) | No double transaction; second attempt is blocked while one is in progress | |
| H15 | Check your wallet's NFT list after redeeming | Reward token is really there with the right amount | |

Notes:

---

## 13. Block I — Batch redeem

| ID | What to do | Expected | R |
|----|------------|----------|---|
| I01 | Earn credits for 2+ rewards, then type `batch` | Guided batch input opens | |
| I02 | Enter a valid amount (e.g. `batch 2`) | Redeem count is set to 2 | |
| I03 | Enter `batch 0` | Rejected (`BATCH MUST BE AT LEAST 1`) | |
| I04 | Enter more than your credits allow | Rejected with an `INSUFFICIENT CREDITS` explanation | |
| I05 | Enter more than the per-transaction cap (over 20) | Rejected with a clear cap message | |
| I06 | Enter a negative number or letters | Rejected gracefully | |
| I07 | Complete a batch redeem of 2+ | All rewards arrive; the fee is charged **once** | |
| I08 | Use **BATCH** on the phone activity band with 1 credit | Dimmed or explains it needs at least 2 credits | |
| I09 | Verify the batch on the explorer | One `Redeemed` operation with the full quantity | |

Notes:

---

## 14. Block J — Create wizard (Track 2)

Uses the collection and reward token you minted in §1.3. Do this block **before** the burn and redeem blocks.

### Step 1 — Burn collection

| ID | What to do | Expected | R |
|----|------------|----------|---|
| J01 | Open `/create` | Redirects to `/create/wizard` | |
| J02 | Open the wizard disconnected | Prompts you to connect to list collections | |
| J03 | Connect | Your collections appear (or a clear empty state) | |
| J04 | Try **Next** with nothing selected | Blocked | |
| J05 | Select a collection, then deselect it | Selection toggles correctly | |
| J06 | Select and continue | Step 2 loads its tokens | |

### Step 2 — Burn tokens

| ID | What to do | Expected | R |
|----|------------|----------|---|
| J07 | Try **Next** with no token selected | Blocked (`Select at least one burn token.`) | |
| J08 | Select one token | Its required-editions field appears | |
| J09 | Use **Select all** with many tokens | Caps at the contract limit (20) with a clear warning | |
| J10 | Set required editions to 0 | Blocked / clamped to at least 1 | |
| J11 | Set required editions above what you own | Clamped to your balance | |
| J12 | Set different requirements per token | All values persist when you navigate back and forth | |

### Step 3 — Reward collection

| ID | What to do | Expected | R |
|----|------------|----------|---|
| J13 | Try **Next** with nothing selected | Blocked | |
| J14 | Select the **same** collection you used for burning | Allowed at this step (the token clash is caught in step 4) | |
| J15 | Select a different collection | Proceeds | |

### Step 4 — Reward token and economics

| ID | What to do | Expected | R |
|----|------------|----------|---|
| J16 | Pick a reward token that is also a **burn token** in the same collection | Blocked with a clear explanation | |
| J17 | Set editions per redeem to 0 | Blocked (`Editions per redeem must be at least 1.`) | |
| J18 | Set reward deposit **below** editions per redeem | Blocked with the "must be >= reward amount" message | |
| J19 | Set a deposit that is **not a multiple** of editions per redeem (e.g. 5 deposit / 2 per redeem) | Blocked with the "must be a multiple" message | |
| J20 | Set a deposit **above** what you own | Blocked / clamped | |
| J21 | Set credits per redeem to 0 | Blocked / clamped to at least 1 | |
| J22 | Leave the redeem fee at 0 | Accepted — the UI explains the platform minimum will apply | |
| J23 | Set a custom redeem fee (e.g. 1 tez) | Accepted and reflected on the review step | |
| J24 | Enter a decimal or negative fee | Handled sensibly, no NaN anywhere | |

### Step 5 — Name, slug and limits

| ID | What to do | Expected | R |
|----|------------|----------|---|
| J25 | Leave the name empty | Blocked (`Campaign name is required`) | |
| J26 | Type a name over 64 characters | Blocked or capped at 64 | |
| J27 | Type a name with accents/emoji (e.g. `Coleção 🔥`) | Slug is auto-generated as clean lowercase ASCII (`colecao`) | |
| J28 | Edit the slug manually, then change the name | Your manual slug is not silently overwritten | |
| J29 | Slug with 2 characters | Blocked (`Slug must be 3–40 characters`) | |
| J30 | Slug with uppercase or spaces (`My Slug`) | Blocked (`Slug may only use lowercase letters, numbers, and single hyphens`) | |
| J31 | Slug with double hyphen (`a--b`) | Blocked | |
| J32 | Slug starting or ending with a hyphen (`-abc`, `abc-`) | Blocked | |
| J33 | Slug ending in `-id` (`summer-id`) | Blocked (`Slug must not end with "-id"`) | |
| J34 | Slug over 40 characters | Blocked or capped | |
| J35 | Leave both start and end times empty | Accepted (campaign with no time window) | |
| J36 | Set start **after** end | Blocked (`Start time must be earlier than end time.`). Next stays disabled | |
| J37 | Set a start time in the **future** only | Accepted — campaign will be Scheduled | |
| J38 | Set an end time a few minutes in the future | Accepted — useful for testing the Grace state later | |
| J38a | Set a start or end in the **past** | Blocked (`Start time must be now or later.` / `End time must be in the future.`) | |
| J38b | Set a time more than **10 years** out | Blocked (`must be within 10 years.`) | |
| J39 | Set per-address max to 0 | Accepted, meaning unlimited (UI should make that clear) | |
| J40 | Set per-address max to 1 | Accepted | |
| J41 | Enter letters in a number field | Handled gracefully, no NaN | |

### Step 6 — Review

| ID | What to do | Expected | R |
|----|------------|----------|---|
| J42 | Read the whole review screen | Every value matches what you entered | |
| J43 | Check the projected campaign URL | Shows the `{slug}-id{N}` format | |
| J44 | Check the platform fee shown | Matches the fee the wallet will ask for. A zero fee shows **Free** | |
| J45 | Click the Factory address link | Opens the correct contract on the explorer | |
| J46 | Jump back to step 2 from the progress bar, then return to 6 | Nothing is lost | |
| J47 | Reload the page mid-wizard | Either your draft is restored or you are told it was lost — no half-broken state | |
| J48 | On a phone, open a step that is invalid | A thin amber line sits under the step tabs. It does not cover the tabs. A tap opens the full text | |
| J49 | On a phone, look above the bottom buttons | A short fade there is expected, and it turns solid before the buttons. Home and campaign do not have this fade (D18) | |

Notes:

---

## 15. Block K — Preview

| ID | What to do | Expected | R |
|----|------------|----------|---|
| K01 | Click **Preview** from the wizard | Opens the campaign interface with a `PREVIEW` banner | |
| K02 | Read the banner | Clearly says it is not on-chain yet | |
| K03 | Try to burn in preview | Blocked with a "preview only" message | |
| K04 | Try to redeem in preview | Blocked with a "preview only" message | |
| K05 | Go back to the wizard from preview | Your draft is intact | |
| K06 | Open `/create/preview` directly in a new tab | Says there is no draft and links back to the wizard | |
| K07 | Click Preview with an invalid form | Tells you what is wrong instead of opening a broken preview | |

Notes:

---

## 16. Block L — Creating the campaign on-chain

| ID | What to do | Expected | R |
|----|------------|----------|---|
| L01 | Click **Create** | Confirmation dialog shows the platform fee in tez | |
| L02 | Cancel the dialog | Nothing is sent | |
| L03 | Confirm | Wallet asks to approve the reward token, then to create + deposit | |
| L04 | Reject the first signature | Clear message; nothing created | |
| L05 | Reject the second signature | Clear message; nothing created; no orphan approval problem on retry | |
| L06 | Approve both | Success message with the campaign link | |
| L07 | Use the **copy URL** button | Correct link on your clipboard | |
| L08 | Click **Open campaign** | The new campaign loads and is Live (or Scheduled) | |
| L09 | Verify on the explorer | Reward deposit left your wallet; fee reached the platform wallet; `CampaignCreated` event exists | |
| L10 | Create with insufficient tez for the fee | Readable "not enough tez" message before or from the wallet | |
| L11 | Create a second campaign with the **same slug base** | Works — the id suffix makes it unique | |
| L12 | Refresh `/campaigns?tab=yours` | Both campaigns are listed | |

Notes:

---

## 17. Block M — Creator dashboard and closing

| ID | What to do | Expected | R |
|----|------------|----------|---|
| M01 | Open `/campaigns?tab=yours` as creator | Your campaigns with their current status | |
| M02 | Open the Status panel | Stock, redeems, revenue, and a daily redeem chart. The fee (Default or Custom, with the amount) sits on the `Status — name` line | |
| M03 | Cross-check the numbers on the explorer | They match | |
| M04 | Start a close/withdraw and cancel it | Nothing happens on-chain | |
| M05 | Withdraw **to me** (mode 0) | Unredeemed rewards return to your wallet; campaign becomes Closed | |
| M06 | Withdraw **to community** (mode 1) | Rewards go to the community wallet; campaign Closed | |
| M07 | Withdraw **to burn** (mode 2) | Requires typing `BURN` to confirm; rewards are destroyed | |
| M08 | Type the wrong confirmation phrase for burn mode | Aborted (`confirmation phrase did not match`) | |
| M09 | Try to withdraw an already-closed campaign | Blocked with a clear message | |
| M10 | Open your **partner's** campaign in the Yours tab or try to close it | Not offered at all — only the creator can close | |
| M11 | Withdraw a campaign whose rewards are fully committed to outstanding credits | Blocked with an explanation, not a raw contract error | |
| M12 | Have your partner burn on your campaign, keep their credits unspent, then close it — and ask them to redeem | Still possible during the post-close grace window | |
| M13 | After closing, check your partner's view of the campaign | Status shows Closed for them too, with an honest explanation of what they can still do | |

Notes:

---

## 18. Block N — Lifecycle states

These need campaigns configured on purpose. Create a few short-lived ones of your own: one starting a few minutes in the future (Scheduled), one ending a few minutes in the future (to watch it reach Grace), and one with a tiny reward deposit so it depletes fast.

| ID | Scenario | Expected | R |
|----|----------|----------|---|
| N01 | Campaign with a **future start** | Shows **Scheduled**; burn and redeem blocked | |
| N02 | Wait for the start time to pass, reload | Becomes **Live**; burn works | |
| N03 | Campaign with all rewards redeemed | Shows **Depleted**; redeem blocked | |
| N04 | Campaign whose end time just passed | Shows **Grace**; burn and redeem blocked | |
| N05 | Hold credits on a campaign that reaches its end time | Credits are forfeit (expected — §4); message is clear about it | |
| N06 | Campaign closed by the creator | Shows **Closed** | |
| N07 | Redeem with credits during the post-close grace window | Works | |
| N08 | Scheduled and Live campaigns in `/campaigns` Active tab | Both appear on Active. Grace and Closed are on the History tab, not on Active | |
| N09 | Status label on the campaign page vs the index card | Consistent in both places | |

Notes:

---

## 19. Block O — Errors and resilience

| ID | What to do | Expected | R |
|----|------------|----------|---|
| O01 | Turn off wifi, then try an action | Readable network error, not a frozen UI | |
| O02 | Turn wifi back on and retry | Recovers without a page reload | |
| O03 | Reload in the middle of a pending transaction | App recovers; when the tx confirms, state catches up after a refresh | |
| O04 | Use the browser **Back** button on every page | No broken or blank screens | |
| O05 | Use **Forward** after Back | Same | |
| O06 | Open two tabs with the same campaign and act in both | No corrupted state; each tab recovers on refresh | |
| O07 | Lock the wallet mid-flow, then act | Asks you to unlock; no silent failure | |
| O08 | Leave the app idle for 15+ minutes, then act | Either still connected or a clear re-connect prompt | |
| O09 | Reload the campaign page many times quickly | No rate-limit error page; if throttled, the message is readable | |
| O10 | Open a campaign id that does not exist (`/burn/99999`) | Clear not-found message | |
| O11 | Open `/admin` with a non-admin wallet | `Access denied` — no admin controls rendered at all | |
| O12 | Open `/admin` disconnected | Asks you to connect | |
| O13 | Sign a transaction, then close the wallet popup before it broadcasts | App does not claim success | |
| O14 | Send a transaction while Shadownet is stalled | Long wait is communicated; app does not show a false failure | |
| O15 | Check the browser console across the whole session | Note every red error (paste them in the bug log) | |

Notes:

---

## 20. Block P — UX, readability, accessibility

| ID | What to check | Expected | R |
|----|---------------|----------|---|
| P01 | Text contrast on the LCD/terminal panels | Readable, including in bright light | |
| P02 | Navigate using **Tab** only | You can reach the important controls; focus is visible | |
| P03 | Activate buttons with **Enter/Space** | Works | |
| P04 | Loading states | Every wait shows something; never a blank frozen screen | |
| P05 | Error messages | Understandable by a non-developer; no raw contract errors like `NO_REDEEM_CREDIT` leaking through | |
| P06 | Copy and wording | No typos, no placeholder text, no Portuguese in the UI | |
| P07 | Numbers and fees | Consistent formatting (tez amounts, editions, credits) | |
| P08 | Dates and times | Match your local timezone expectations, or clearly state the timezone | |
| P09 | Long collection/token names | Truncate cleanly | |
| P10 | Images | Placeholder when missing; no broken-image icons | |
| P11 | First-time understanding | Could you tell what to do without asking anyone? Note where you got lost | |
| P12 | Browser dark/light mode and OS reduce-motion | Nothing becomes unreadable or nauseating | |

Notes:

---

## 21. Block Q — Platform admin (Track 3, host only)

Only the wallet that is the Factory's `platform_wallet` can do this.

| ID | What to do | Expected | R |
|----|------------|----------|---|
| Q01 | Open `/admin` as the platform wallet | Dashboard loads with Overview / Campaigns / Settings | |
| Q02 | Overview numbers | Platform fee, factory balance, campaign counts, redeems, locked rewards all plausible | |
| Q03 | Campaigns tab filters (all / active / closed) | Filter correctly | |
| Q04 | Revenue table | Loads, or shows a clear error if the indexer is down | |
| Q05 | Set platform fee | Applies on-chain; the wizard asks for the new amount afterwards | |
| Q06 | Set create burn cap outside 1–20 | Rejected client-side with a clear message | |
| Q07 | Set burn batch cap to a valid value | Applies; the burn UI respects the new cap | |
| Q08 | Set redeem quantity cap to a valid value | Applies; batch redeem respects it | |
| Q09 | Set grace period outside 1–14 days | Rejected client-side | |
| Q10 | Set grace period to a valid value | Applies immediately to open campaigns | |
| Q11 | Set redeem fee minimum | Applies to campaigns created with fee 0 | |
| Q12 | Set a fee split that does not sum to 100% | Rejected (`Split must sum to 100%`) | |
| Q13 | Set a valid fee split | Applies; a later redeem distributes accordingly | |
| Q14 | Set community wallet with an invalid address | Rejected client-side | |
| Q15 | Propose a new admin wallet, then accept from that wallet | Two-step transfer works; old wallet loses access | |
| Q16 | Withdraw excess tez | Only excess is withdrawable; confirmation dialog appears | |
| Q17 | Recover stuck tokens with an amount above the unlocked balance | Rejected — campaign-locked rewards cannot be touched | |
| Q18 | Recover stuck tokens, valid case | Confirmation dialog, then tokens reach the destination | |

Notes:

---

## 22. Bug log

One row per **F** result. Add rows as needed.

| # | Test ID | What happened | Steps to reproduce | Device / browser / wallet | Tx hash or console error | Screenshot? | Severity |
|---|---------|---------------|--------------------|---------------------------|--------------------------|-------------|----------|
| 1 | | | | | | | |
| 2 | | | | | | | |
| 3 | | | | | | | |
| 4 | | | | | | | |
| 5 | | | | | | | |

**Severity guide**

| Level | Meaning |
|-------|---------|
| **Blocker** | Lost tokens/tez, or a core flow is impossible |
| **Major** | Flow works but breaks badly in a common case |
| **Minor** | Wrong wording, wrong number, awkward layout |
| **Nit** | Cosmetic |

---

## 23. Overall feedback

Free text — this is often the most valuable part of the whole form.

1. **In one sentence, what does this app do?** (answer without re-reading the docs)

2. **Where did you get stuck or confused?**

3. **What did you expect to happen that didn't?**

4. **Was anything scary or unclear before you signed a transaction?** (burning is irreversible — did you feel informed?)

5. **What felt slow?**

6. **What would you remove?**

7. **What is missing?**

8. **Would you use this for a real collection? Why or why not?**

9. **Rate 1–5:**

| Aspect | 1–5 |
|--------|-----|
| Ease of understanding | |
| Visual design | |
| Trust / safety feeling | |
| Speed | |
| Mobile experience | |
| Overall | |

---

## 24. Completion summary

| Block | Cases | P | F | B | S |
|-------|-------|---|---|---|---|
| A Wallet | 10 | | | | |
| B Landing desktop | 14 | | | | |
| C Terminal commands | 22 | | | | |
| D Mobile | 22 | | | | |
| E Campaigns index | 12 | | | | |
| F Campaign page | 12 | | | | |
| G Burn | 24 | | | | |
| H Redeem | 15 | | | | |
| I Batch | 9 | | | | |
| J Wizard | 51 | | | | |
| K Preview | 7 | | | | |
| L Create on-chain | 12 | | | | |
| M Creator / close | 13 | | | | |
| N Lifecycle | 9 | | | | |
| O Errors | 15 | | | | |
| P UX / a11y | 12 | | | | |
| Q Admin | 18 | | | | |

**Send back:** this filled form + screenshots + any tx hashes.

---

*Burn-to-Redeem Tezos · community test round · Shadownet*
