# Documentação – Burn to Redeem Tezos

Documentação do projeto: visão geral, arquitetura, features, estrutura da home, APIs e setup.

## Índice da documentação

| Pasta | Conteúdo |
|-------|----------|
| [**arquitetura**](./arquitetura/) | Visão do sistema, fluxos, stack, decisões técnicas; **[Schemas e links partilháveis](./arquitetura/schemas-links-partilhaveis.md)**; **[Roadmap de implementação](./arquitetura/roadmap-implementacao.md)** (Fases 1–3, factory, Supabase, analytics, monetização) |
| [**features**](./features/) | Funcionalidades: Home, Simulação, Create (coleções/tokens objkt, limites, metadata), Wallet |
| [**estrutura**](./estrutura/) | Estrutura do código (pastas, componentes, lib); **[Estrutura da Home](./estrutura/home.md)** (banner, 3 painéis, simulação) |
| [**apis**](./apis/) | Rotas de API (objkt, redeem), cliente `objkt.ts`, variáveis de ambiente |
| [**setup**](./setup/) | Como rodar o projeto, env vars, build; deploy Shadownet; definir taxa (`set_platform_fee`) |
| [**repositorio**](./repositorio/) | Organização do repo (app na raiz, contratos, scripts, docs) |

## Referências externas

- [Referências e links](./referencias.md) – Testnets Tezos, objkt.com API, documentação oficial (ex.: [Testing on testnets](https://docs.tezos.com/developing/testnets)).

## Links rápidos

- [README principal do projeto](../README.md)
- [Estrutura da página inicial (Home)](./estrutura/home.md)
- [Como rodar o projeto](./setup/README.md)
- [Deploy do factory na Shadownet](./setup/deploy-shadownet.md) · [Testar o factory](./setup/test-factory-shadownet.md)

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
