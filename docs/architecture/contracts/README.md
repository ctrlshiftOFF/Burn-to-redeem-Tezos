# Factory contract

Documentation for the **Burn-to-Redeem Factory** contract (`contracts/src/factory.py`).

**Nomenclature:** [ADR-007](../decisions.md#adr-007) (2026-07-17) — storage, entrypoints, and views use the standardized names below. **Shadownet Factory (2026-07-28):** `KT1FJnNCFRinjmFSabjNgdfHo5BT6NLAscoW` — AR-1/AR-2 ABI live; see [deploy-shadownet.md](../../guides/deploy-shadownet.md).

**Pre-deploy audit (2026-07-20):** [factory-pre-deploy-audit-2026-07-20.md](factory-pre-deploy-audit-2026-07-20.md) — F-1/F-2/F-3/F-4/F-5 coded; F-6 grace → storage + admin set/get; **Shadownet redeployed 2026-07-28**. Required input for [D-14](../decisions.md#d-ids) before mainnet.

**Hygiene / optimization backlog (2026-07-20):** [factory-hygiene-optimization-backlog-2026-07-20.md](factory-hygiene-optimization-backlog-2026-07-20.md) — material **H-1 / H-3 / H-4 / H-9** + re-audit **RA-1 / RA-2 / RA-3** fixed; cosmetic **H-2 / H-5…H-8 deferred**; not a mainnet gate unless promoted.

**Rigorous audit (2026-07-22):** [factory-audit-2026-07-22.md](factory-audit-2026-07-22.md) — independent full-source pass. **AR-1/AR-2 fixed** on 2026-07-28 (redeem-slot caps + reward-backing gate on burn). **AR-3/AR-4/AR-5 accepted for v1** (withdraw without end_time, natural-end grace policy, fee recipients must accept tez).

## Documents

| Document | Description |
|----------|-------------|
| [Factory specification](factory-spec.md) | Operating model, storage, entrypoints, views, create/burn/redeem flows, eligibility rules |
| [Factory security](factory-security.md) | Security analysis: strengths, risks (insufficient deposit, excess tez, FA2 trust), recommendations |
| [**Pre-deploy audit (2026-07-20)**](factory-pre-deploy-audit-2026-07-20.md) | Full review of undeployed source + doc drift; open High/Medium findings before mainnet |
| [**Hygiene & optimization backlog (2026-07-20)**](factory-hygiene-optimization-backlog-2026-07-20.md) | Material hygiene + RA closed; cosmetic H-2/H-5…H-8 deferred |
| [**Rigorous audit (2026-07-22)**](factory-audit-2026-07-22.md) | Independent full-source pass; AR-1/AR-2 fixed (2026-07-28); AR-3/AR-4/AR-5 accepted for v1 |
| [Factory fees and donation](factory-fees-donation.md) | Design options: fixed fee, excess handling, donation-only, fee + optional donation, split with community wallet |
| [Factory nested bigmaps](factory-bigmaps.md) | Historical note: nested big_maps and `unexpected_lazy_storage`; flattening storage (resolved in current contract) |

**Historical audits (point-in-time):** [contracts/audit/](../../../contracts/audit/) — do not treat as current ABI truth without cross-check.

**Implemented:** [Campaign name and slug](../../updates/campaign-name-slug.md) — on-chain `name` / `{slug_base}-id{N}` URLs.

## References

- [Tezos Docs](https://gitlab.com/tezos/docs/-/tree/main/docs) · [FA2 / TZIP-12](https://docs.tezos.com/architecture/tokens/FA2)
- Implementation: `contracts/src/factory.py`

---

*Burn-to-Redeem Tezos documentation · 2026-07-28*
