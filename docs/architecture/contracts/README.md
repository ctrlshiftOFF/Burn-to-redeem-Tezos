# Factory contract — start here

The **Burn-to-Redeem Factory** (`contracts/src/factory.py`) is the single on-chain contract behind this app. This page is the entry point: what it does, what's true right now, and where to go depending on what you need. It does not duplicate the spec — it points to it.

## 1. What it does, in one paragraph

Anyone can create a **campaign**: deposit a reward FA2 token into the Factory, and set how many editions of a burn FA2 token buy one "credit." Anyone can then burn their tokens against that recipe to earn credits, and spend credits to redeem the reward — straight from the Factory's custody, no backend involved. The creator can withdraw unredeemed rewards later; if a campaign is abandoned past its grace period, anyone can trigger `claim_expired` to send leftovers to the community wallet.

Full mental model, roles, and step-by-step flows: [factory-spec.md §1–§3](factory-spec.md#1-operating-model).

## 2. Current truth (pin this)

| | |
|---|---|
| **Network** | Shadownet (testnet; Ghostnet deprecated) |
| **Factory address** | `KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW` (originated 2026-07-28, ADR-007 ABI + AR-1/AR-2 burn gates) |
| **Explorer** | https://shadownet.tzkt.io/KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW |
| **Prior address (historical only)** | `KT19scHPrWx6wXaM1kdFkoFV5qx5BxL4PLcC` |
| **App wrapper** | `src/lib/factory.ts` (reads `NEXT_PUBLIC_FACTORY_ADDRESS`) |
| **Mainnet** | Not deployed — blocked on [D-14](../decisions.md#d-ids) (audit reconciliation / third-party audit) |

If you redeploy, update `NEXT_PUBLIC_FACTORY_ADDRESS` and this table in the same turn ([docs-sync rule](../../../.cursor/rules/docs-sync.mdc)).

## 3. What's live vs what's accepted as-is

**Fixed and live on the address above:**

- **AR-1** — `burn_batch` rejects a burn if the redeem slots it would imply (pending + new credits) exceed `per_address_max` / `total_max`.
- **AR-2** — `burn_batch` rejects a burn if the full redeem units it would imply exceed `reward_balance` — burns can no longer mint credits the campaign can't back.
- **F-1…F-5** (pre-deploy audit) — closure policy, withdraw commitment math, burn-list caps, `ExpiredClaimed` event, duplicate `token_id` rejection.

**Accepted product decisions for v1** (not bugs — do not re-report without a new angle):

- **AR-3** — creator can `withdraw` anytime while a campaign is open, no mandatory wait for `end_time`.
- **AR-4** — once `end_time` passes, redeem stops and outstanding credits are forfeit; the grace period only gives the creator time to `withdraw`, it does not extend redeeming.
- **AR-5** — `platform_wallet`, `community_wallet`, and a creator receiving a custom fee share must all accept tez, or the `redeem` that pays them reverts.

Detail and rationale: [factory-security.md §3](factory-security.md#3-risks-and-recommendations), [rigorous audit](factory-audit-2026-07-22.md).

## 4. I need to… (map by intent)

| I need to… | Go to |
|---|---|
| Understand storage, entrypoints, views, flows in full | [factory-spec.md](factory-spec.md) |
| See every error string and what triggers it | [factory-spec.md §6](factory-spec.md#6-entrypoints-summary) + `contracts/src/factory.py` |
| Understand trust boundaries and threat model | [factory-security.md](factory-security.md) |
| See what was found and fixed before Shadownet ship | [factory-pre-deploy-audit-2026-07-20.md](factory-pre-deploy-audit-2026-07-20.md) |
| See the independent full-source audit (AR-1…AR-5) | [factory-audit-2026-07-22.md](factory-audit-2026-07-22.md) |
| Read the external review of Factory `KT19fWVnFfCWg78N4pQnTAfY1Dd9BAssfqHr` (2026-12-05, Jack) | [factory-external-review-2026-12-05.md](factory-external-review-2026-12-05.md) — not a formal audit; IDs are `F-01`…`F-08`, not July `F-1`…`F-5` |
| See which of those findings match decisions already made | [factory-external-review-2026-12-05-comparison.md](factory-external-review-2026-12-05-comparison.md) |
| See gas/DRY/hygiene cleanup history (not correctness) | [factory-hygiene-optimization-backlog-2026-07-20.md](factory-hygiene-optimization-backlog-2026-07-20.md) |
| Understand the fee model and design alternatives considered | [factory-fees-donation.md](factory-fees-donation.md) |
| Understand why storage is flattened (nested big_map history) | [factory-bigmaps.md](factory-bigmaps.md) |
| See how the app UI calls into the Factory | [../flow-ui-factory.md](../flow-ui-factory.md) |
| Compile or deploy the contract | [../../guides/deploy-shadownet.md](../../guides/deploy-shadownet.md) — **WSL only**, SmartPy doesn't run on Windows |
| Run an end-to-end create → burn → redeem check | [../../guides/test-factory-shadownet.md](../../guides/test-factory-shadownet.md) |
| Run a manual QA pass (external testers) | [../../guides/community-test-form.md](../../guides/community-test-form.md) |
| Understand the on-chain name/slug format | [../../updates/campaign-name-slug.md](../../updates/campaign-name-slug.md) |
| Check pre-refactor (v1, pre-ADR-007) contract audits | [contracts/audit/](../../../contracts/audit/) — **historical, do not treat as current ABI** |

## 5. Source of truth, in order

1. **Code** — `contracts/src/factory.py`. If a doc disagrees with the deployed contract, the code wins.
2. **Spec** — [factory-spec.md](factory-spec.md), kept in sync with the code.
3. **This page** — orientation and current pinned state only; not authoritative on ABI details.

Audits and the hygiene backlog are **point-in-time** reports — they record what was true when written, not the current state. Fix status lines are updated in place; the narrative around them is not rewritten.

The [2026-12-05 external review](factory-external-review-2026-12-05.md) is someone else's text (Jack, [jtez.xyz](https://jtez.xyz/)). It does not replace the pinned address above and it does not close [D-14](../decisions.md#d-ids). Later changes that come from it are cited in the [comparison note](factory-external-review-2026-12-05-comparison.md).

## References

- [Tezos Docs](https://gitlab.com/tezos/docs/-/tree/main/docs) · [FA2 / TZIP-12](https://docs.tezos.com/architecture/tokens/FA2)
- [ADR-007](../decisions.md#adr-007) — storage/entrypoint/view naming standard
- [D-14](../decisions.md#d-ids) — mainnet audit reconciliation gate

---

*Burn-to-Redeem Tezos documentation · 2026-12-13*
