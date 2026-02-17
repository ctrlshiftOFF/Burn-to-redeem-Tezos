# Referências externas

Links úteis para desenvolvimento e testes no ecossistema Tezos.

## Documentação oficial Tezos (smart contracts, FA2)

- **Tezos Docs (GitLab)** – Documentação oficial: smart contracts, entrypoints, storage, views, deploying, languages.  
  https://gitlab.com/tezos/docs/-/tree/main/docs

- **FA2 tokens (TZIP-12)** – Padrão de tokens Tezos: `transfer`, `balance_of`, `update_operators`; ver TZIP-12 para erros e detalhes.  
  https://docs.tezos.com/architecture/tokens/FA2  
  https://gitlab.com/tezos/tzip/-/blob/master/proposals/tzip-12/tzip-12.md

- **Smart contracts (GitLab)** – Secção de contratos: entrypoints, storage, views, deploying.  
  https://gitlab.com/tezos/docs/-/tree/main/docs/smart-contracts

## Testnets e desenvolvimento

- **Testing on testnets** – Documentação oficial Tezos sobre redes de teste (Shadownet, Weeklynet, faucets, RPCs).  
  https://docs.tezos.com/developing/testnets  

  Resumo rápido:
  - **Shadownet:** testnet principal, ambiente de pré-produção (usada neste projeto).
  - **Shadownet TzKT (explorador):** https://shadownet.tzkt.io/ — consultar contratos e operações.
  - **Teztnets** (detalhes atuais, faucets, nós): https://teztnets.com/
  - **Deploy do projeto na Shadownet:** [docs/setup/deploy-shadownet.md](setup/deploy-shadownet.md). Factory de referência: [KT1WcjAZmLhNqFp68QHApH71uTXir1XHXRCL](https://shadownet.tzkt.io/KT1WcjAZmLhNqFp68QHApH71uTXir1XHXRCL). API TzKT Shadownet: https://api.shadownet.tzkt.io/

## APIs e indexadores

- **objkt.com API v3** (GraphQL) – Fonte de dados do projeto para coleções e tokens.  
  https://data.objkt.com/docs/  
  Explorer: https://data.objkt.com/explore/

- **TzKT API** – Balances e operações; em Shadownet: https://api.shadownet.tzkt.io/ (por vezes balances vazios → fallback RPC no projeto).  
  https://api.tzkt.io/

## Documentação do projeto

- [README principal do projeto](../README.md)
- [Setup e execução](setup/README.md)
- [Estrutura da Home](estrutura/home.md)

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
