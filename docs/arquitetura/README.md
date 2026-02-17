# Arquitetura

## Visão geral

O sistema é um **front-end + API** para o fluxo **Burn to Redeem** na blockchain Tezos:

1. **Criar campanha:** Em `/create` (wizard) o utilizador configura burn/reward (coleções/tokens do objkt.com), limites e metadata. Submete com **create_and_deposit** no Factory (taxa via `get_platform_fee`); após confirmação obtém `campaign_id` e o link `/burn/[campaign_id]`. Opção "Simular" grava esquema no localStorage e redireciona para `/`.
2. **Burn/Redeem por campanha:** A rota **`/burn/[campaign_id]`** carrega os dados da campanha do Factory (`get_campaign`), lista tokens queimáveis (TzKT ou fallback RPC) e créditos (`get_redeem_credits`). Queima e resgate chamam o Factory (`burn`, `redeem`).
3. **Home** (`/`): Modo simulação (localStorage) com tokens reais e processo mock; ou dados do contexto Tezos.

O backend (API Routes) usa objkt.com e, quando aplicável, TzKT ou RPC para tokens; o redeem on-chain é feito pela wallet do utilizador via Factory.

## Stack

- **Front:** Next.js 14 (App Router), React 18, TypeScript, Tailwind, Framer Motion
- **Tezos:** Taquito, Beacon Wallet (Beacon SDK)
- **Dados:** objkt.com API v3 (GraphQL) para coleções e tokens; localStorage para esquema de simulação
- **APIs:** Next.js Route Handlers em `src/app/api/`

## Fluxos principais

- **Create:** Formulário em `/create` → seleção de coleções/tokens (objkt), limites, metadata → “Create Scheme” (on-chain, quando disponível) ou “Simular” (grava esquema e redireciona para `/`).
- **Simulação:** Esquema em localStorage → Home mostra tokens reais (burn + reward), janela de tempo e limites; botão Queimar executa apenas lógica mock (mensagens no LCD).
- **Burn (real):** Em `/burn/[campaign_id]` o utilizador escolhe um token aceite pela campanha, aprova o Factory como operador FA2 e chama **factory.burn(campaign_id, token_id)**.
- **Redeem:** Na mesma página, após queimar, chama **factory.redeem(campaign_id)**; o Factory transfere o token de recompensa da sua custódia para o utilizador.

## Schemas e links partilháveis

- **[Schemas e links partilháveis](./schemas-links-partilhaveis.md)** — Como gerar um link partilhável por schema; suportar várias páginas de burn/redeem; opções com ou sem base de dados (on-chain, BD, IPFS/Gist) e critérios de escolha.

## Roadmap de implementação

- **[Roadmap de implementação](./roadmap-implementacao.md)** — Fase 1: MVP on-chain (factory, deploy testnet, UI criar campanha + burn/redeem, links `/burn/[campaign_id]`). Fase 2: UX layer (Supabase, tabela campaigns, links `/burn/[slug]`). Fase 3: Analytics e dashboard “Meus Schemas”. Opções de monetização: taxa fixa ao criar vs taxa percentual por burn.
- **[Roadmap Fase 1](./roadmap-fase-1.md)** — Tarefas detalhadas da Fase 1 (onde estamos): contrato factory, deploy testnet, rota `/burn/[campaign_id]`, UI burn/redeem por campanha, UI criar campanha; critérios de conclusão e checklist.

## Contrato Factory

- **[Contrato Factory — Especificação](./contrato-factory.md)** — Modelo “depósito no factory” (criador deposita o token de recompensa no factory para ativar burn & redeem). Storage, estrutura de campanha, entrypoints (`create_campaign`, `redeem`), view `get_campaign`, fluxos de criação e depósito, e regras de elegibilidade para redeem.
- **[Contrato Factory — Segurança](./contrato-factory-seguranca.md)** — Análise de segurança: pontos fortes, riscos (depósito insuficiente, tez em excesso, confiança em FA2) e recomendações.
- **[Contrato Factory — Taxa e doação](./contrato-factory-taxa-e-doacao.md)** — Opções de design: taxa fixa, excesso (devolver/exato/doação), só doação, taxa + doação opcional, repartição com community wallet.

## Decisões técnicas

- **Estado global Tezos/wallet:** React Context (`TezosProvider`) com Beacon singleton para evitar double init.
- **Dados de coleções/tokens:** Cliente GraphQL em `src/lib/objkt.ts`; API routes em `/api/created/*` e `/api/wallet/[address]/tokens`. Em Shadownet, quando o TzKT devolve listas vazias de balances, a app usa fallback RPC (`src/lib/fa2-rpc.ts`, `src/lib/tzkt.ts`) para listar tokens detidos e queimáveis na página de burn.
- **Simulação:** Tipo `SimulationScheme` e helpers em `src/lib/simulation-scheme.ts`; leitura/escrita em localStorage; a home decide entre tokens do esquema e tokens do contexto.
- **Layout e rotas:** Layout raiz com `dynamic = 'force-dynamic'`; API routes com `dynamic = 'force-dynamic'` onde usam request/params.
- **Imagens:** Next/Image com `unoptimized` para URLs externas; data URLs (preview do esquema) usam `<img>`; containers com altura fixa e `sizes` onde se usa `fill`.

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
