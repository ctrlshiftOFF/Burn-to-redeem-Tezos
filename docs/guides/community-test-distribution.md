# Distribute the community test without opening the door

**For:** the person inviting testers. This is not the sheet a tester fills in.  
**Sheet:** [community-test-form.md](community-test-form.md) (for testers).

---

## 1. What you can already show

The sheet covers the player flow and the creator flow: burn, redeem, the phone page with no scroll, and the visual cases for this round.

On a phone, the tester looks at:

- square corners, no pills
- the text band at the foot of the activity window (DEPLOY, INDEX, BATCH, STATUS, GUIDE)
- the GIF animating on confirm
- the gesture that does not stick when switching Burn and Redeem
- the selection grid, three per row, status bar on top
- the wizard notice log when a step is invalid (one mono line: step, level, and code)

On a computer the three-panel terminal is ready for that read. The phone has an open error: burn or redeem can make the wallet say the contract does not exist. That enters the test as a known failure, not as a surprise to hide.

## 2. What still blocks the invite

The Factory for this round **is not originated**. Deploy configs are still pending. The site may already be on Vercel. A live link pointed at the wrong contract only produces a wallet error and useless feedback.

Do not ask anyone to burn or redeem until:

1. The new Factory is live on Shadownet.
2. `NEXT_PUBLIC_FACTORY_ADDRESS` (and the Vercel deploy) point at that contract.
3. The address on the sheet matches that contract. Campaigns on an old KT1 do not count for this round.

## 3. What this round is for

The people are professionals and acquaintances, and the contact is thin. The goal is as much useful feedback as possible, without forcing a form on every tap.

A good session: the person uses the product, notes only what broke, and leaves a short account at the end. The full sheet stays available for anyone who wants to go deep. It is not mandatory homework.

## 4. Options

| Option | For | Against | Effort | Fits here? |
|--------|-----|---------|--------|------------|
| Open link | Zero friction. Anyone can enter. | The group is about 100 people. The link leaks. You do not control who burns what, or who sends feedback back. | Low | Not as the front door |
| Invite 5 to 10 | You choose who answers. You can ask for an end note without being invasive. | Little phone diversity. Someone may disappear. | Low | Yes, this is the core |
| Whitelist: connect the wallet and sign | The `tz1` becomes the credential. Sharing the link is not enough. You see who entered. | Needs a gate in the app and a list. The person needs Temple and a little test tez. | Medium | Yes, after deploy |
| A window with a close date | Creates a deadline. The old link dies. | On its own it does not stop a leak while the window is open. | Low | Yes, as a complement |
| Access code | Fast to explain. | The code leaks in the same group. It does not bind the person. | Low | Too weak alone |
| Cap of about 20 people | Fits how many accounts you can read. | Needs a count. Without a whitelist, the cap is on trust. | Low | Yes, as a limit |

## 5. Recommendation

Combine three things. Do not use the open link as the group invite.

1. **Direct invite for 5 to 10 people.** A personal message, not a post in the group of 100. If the first wave sends accounts back, open more seats up to about 20. Stop there for this round.
2. **Whitelist by wallet signature.** The person connects and signs a fixed message (“I want to join the test”). The app only allows burn, redeem, and create campaign if that `tz1` is on the list. The Vercel link can exist. Without a signature from an allowed address, the on-chain action does not proceed.
3. **One piece of feedback at the end of the session.** Not a form per button. Three free-text questions: what broke, on which device, and whether they would do it again. Whoever wants to fills the sheet. Whoever does not, the short account is enough.

The time window sits on top: the list is valid for about seven days. After that the gate closes, even if the site stays up.

An access code stays out. It does not hold a group that already forwards links.

## 6. What to ask, without a form per action

In the invite message, make this explicit:

- It is testnet. The tez comes from a faucet. Burning removes the test token on purpose.
- Desktop is open for the whole flow.
- On a phone, if the wallet says the contract does not exist, note burn or redeem and paste the sentence. No need to keep trying.
- Do not fill the sheet item by item unless you want to. At the end, answer only this:
  1. What broke or confused you?
  2. Computer or phone? Which device and browser?
  3. What would you look at again?

The sheet stays useful for you: blocks D (phone), G (burn), and H (redeem) are the script, not an obligation for the person you invited.

## 7. Next steps

### 7.1 Factory deploy configs

Before any invite:

- Close the deploy configs that are still pending and originate the Factory on Shadownet. The steps are in [deploy-shadownet.md](deploy-shadownet.md).
- Copy the new KT1 into `NEXT_PUBLIC_FACTORY_ADDRESS` in the Vercel environment and in the local `.env`. Do not reuse the July KT1, or an address the sheet cites only because it was on a development machine.
- Update the address and the explorer link in [community-test-form.md](community-test-form.md) to this round’s contract.
- Confirm on a computer: create a campaign, burn, and redeem. Only then send the invite.

### 7.2 Whitelist gate

When the contract is live:

- A short list of `tz1` addresses, outside the code if possible (environment variable or config), so you can add and remove people without a new contract deploy.
- On entry, the wallet signs a fixed message. The app stores the address that signed and compares it with the list.
- Someone who is not on the list sees the interface and a clear sentence: the test is closed. The transaction never reaches the wallet.
- Cap of about 20 addresses. The list starts with 5 to 10.
- An expiry date in config. After that day, the gate refuses even an address that was on the list.

This does not replace the deploy. A whitelist on top of a Factory that does not exist only changes the error sentence.

### 7.3 Collect the feedback

- One request at the end, the three questions in section 6. A reply in the same conversation you used to invite is enough.
- Do not send the hundreds-of-lines sheet as the first step. Offer the file to anyone who says they want to go case by case.
- Separate what came from a phone. The contract error is already known. The rest of the phone account (band, GIF, gesture, grid, notice log) is what this round has not yet seen on a real device.

## 8. What not to do this round

- Post the Vercel link in the group of about 100 people.
- Require the full sheet as a condition to take part.
- Treat the phone contract error as a new failure from each tester.
- Invite people to burn and redeem before the Factory deploy and before the address is updated in the app and on the sheet.

## 9. Test-kit automation

The whitelist in section 7.2 only opens the door. The kit removes the rest of the manual work: the person does not wait for you to send token by token.

The flow is a simple contract, separate from the Factory:

1. The person connects the wallet and signs.
2. The contract checks the `tz1` against the allowlist. Anyone outside is rejected at the door. The list is a map of addresses, and the check happens before any send — the same role as a mapping with a modifier.
3. If the address passes, one flow delivers the kit: mint or transfer of the test tokens and the NFTs to their wallet.

The button in practice is “get the full kit”. In one visit the person has what they need to exercise burn, redeem, and the visual collection (the grid, the GIF, the confirm step). Without that, each invite depends on you minting on Objkt and transferring by hand.

This comes after the Factory is live. A kit without a campaign cannot burn or redeem. The cap stays the same: about 20 addresses, starting with 5 to 10. Anyone not on the list does not receive the kit and does not continue to the transaction.

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-12-02*
