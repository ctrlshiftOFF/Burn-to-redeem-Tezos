# Organização do repositório

## Estrutura principal

O projeto **Burn to Redeem** é uma única aplicação Next.js na **raiz** do repositório:

- **Raiz:** `package.json`, `next.config.js`, `src/`, `contracts/`, `scripts/`, `docs/`.
- **App:** UI em `/` (Home) e `/create`, APIs em `src/app/api/`, integração Tezos (Taquito, Beacon), objkt.com, simulação (localStorage).
- **Contratos:** SmartPy em `contracts/` (factory, testes, deploy); script de deploy Node em `scripts/deploy-factory.js`.

## Resumo

| O quê | Onde está |
|-------|------------|
| App Burn to Redeem (Home, Create, APIs, objkt, simulação) | Raiz do repo (`src/`, `package.json` na raiz) |
| Contratos SmartPy (factory, testes, compilação) | `contracts/` |
| Deploy do factory (Node + RPC forging) | `scripts/deploy-factory.js` |
| Definir taxa de plataforma após deploy | `scripts/set-platform-fee.js` |
| Documentação (arquitetura, setup, features, APIs) | `docs/` |

Ver [README da documentação](../README.md) para o índice completo.

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
