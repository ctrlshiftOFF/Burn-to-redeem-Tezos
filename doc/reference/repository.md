# Repository layout

## Main structure

The **Burn to Redeem** project is a single Next.js application at the **root** of the repository:

- **Root:** `package.json`, `next.config.js`, `src/`, `contracts/`, `scripts/`, `doc/` (and `docs_old/` with previous docs).
- **App:** UI at `/` (Home) and `/create`, APIs in `src/app/api/`, Tezos integration (Taquito, Beacon), objkt.com, simulation (localStorage).
- **Contracts:** SmartPy in `contracts/` (factory, tests, deploy); Node deploy script in `scripts/deploy-factory.js`.

## Summary

| What | Where |
|------|-------|
| Burn to Redeem app (Home, Create, APIs, objkt, simulation) | Repo root (`src/`, `package.json` at root) |
| SmartPy contracts (factory, tests, compilation) | `contracts/` |
| Factory deploy (Node + RPC forging) | `scripts/deploy-factory.js` |
| Set platform fee after deploy | `scripts/set-platform-fee.js` |
| Documentation (architecture, guides, reference, product) | `doc/` |

See [Documentation index](../README.md) for the full index.

---

*Burn-to-Redeem Tezos documentation · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
