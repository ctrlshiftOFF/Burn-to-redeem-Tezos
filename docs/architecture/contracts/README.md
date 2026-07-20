# Factory contract

Documentation for the **Burn-to-Redeem Factory** contract (`contracts/src/factory.py`).

**Nomenclature:** [ADR-007](../decisions.md#adr-007) (2026-07-17) — storage, entrypoints, and views use the standardized names below. **Shadownet redeploy pending** as of 2026-07-17 (network stalled); the app targets the new ABI — see [deploy-shadownet.md](../../guides/deploy-shadownet.md).

**Pre-deploy audit (2026-07-20):** [factory-pre-deploy-audit-2026-07-20.md](factory-pre-deploy-audit-2026-07-20.md) — **open findings** (closure / outstanding credits, `burn_batch` length cap, docs drift). Required input for [D-14](../decisions.md#d-ids) before mainnet.

## Documents

| Document | Description |
|----------|-------------|
| [Factory specification](factory-spec.md) | Operating model, storage, entrypoints, views, create/burn/redeem flows, eligibility rules |
| [Factory security](factory-security.md) | Security analysis: strengths, risks (insufficient deposit, excess tez, FA2 trust), recommendations |
| [**Pre-deploy audit (2026-07-20)**](factory-pre-deploy-audit-2026-07-20.md) | Full review of undeployed source + doc drift; open High/Medium findings before mainnet |
| [Factory fees and donation](factory-fees-donation.md) | Design options: fixed fee, excess handling, donation-only, fee + optional donation, split with community wallet |
| [Factory nested bigmaps](factory-bigmaps.md) | Historical note: nested big_maps and `unexpected_lazy_storage`; flattening storage (resolved in current contract) |

**Historical audits (point-in-time):** [contracts/audit/](../../../contracts/audit/) — do not treat as current ABI truth without cross-check.

**Implemented:** [Campaign name and slug](../../updates/campaign-name-slug.md) — on-chain `name` / `{slug_base}-id{N}` URLs.

## References

- [Tezos Docs](https://gitlab.com/tezos/docs/-/tree/main/docs) · [FA2 / TZIP-12](https://docs.tezos.com/architecture/tokens/FA2)
- Implementation: `contracts/src/factory.py`

---

*Burn-to-Redeem Tezos documentation · 2026-07-20*
