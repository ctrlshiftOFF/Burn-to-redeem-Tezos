# Arquitetura

## Visão geral

O sistema é um **front-end + API** para o fluxo **Burn to Redeem** na blockchain Tezos:

1. O utilizador pode **criar esquemas** em `/create` (coleções/tokens de burn e reward, limites, metadata) usando dados reais do objkt.com.
2. Pode **simular** a página de burn-to-redeem: o esquema é guardado no localStorage e a home exibe os tokens reais e um processo de queima **mock** (sem contrato).
3. Na **home** (`/`), com ou sem simulação: liga o “sistema”, escolhe um token para queimar e dispara o processo; em modo real (quando existir integração) chamará o contrato para queima e redeem.

O backend (API Routes) usa Taquito e assinante do criador para executar transferências FA2 no fluxo de redeem.

## Stack

- **Front:** Next.js 14 (App Router), React 18, TypeScript, Tailwind, Framer Motion
- **Tezos:** Taquito, Beacon Wallet (Beacon SDK)
- **Dados:** objkt.com API v3 (GraphQL) para coleções e tokens; localStorage para esquema de simulação
- **APIs:** Next.js Route Handlers em `src/app/api/`

## Fluxos principais

- **Create:** Formulário em `/create` → seleção de coleções/tokens (objkt), limites, metadata → “Create Scheme” (on-chain, quando disponível) ou “Simular” (grava esquema e redireciona para `/`).
- **Simulação:** Esquema em localStorage → Home mostra tokens reais (burn + reward), janela de tempo e limites; botão Queimar executa apenas lógica mock (mensagens no LCD).
- **Burn (real, futuro):** Seleção de token na home → assinatura na wallet → chamada ao contrato para queima.
- **Redeem:** Após queima (ou em teste) → POST `/api/redeem` com contrato, endereço do utilizador e token ID → backend assina transferência FA2 do criador para o utilizador.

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
- **Dados de coleções/tokens:** Cliente GraphQL em `src/lib/objkt.ts` (chamadas no cliente a partir do Create); API routes em `/api/created/*` e `/api/wallet/[address]/tokens` também usam objkt.
- **Simulação:** Tipo `SimulationScheme` e helpers em `src/lib/simulation-scheme.ts`; leitura/escrita em localStorage; a home decide entre tokens do esquema e tokens do contexto.
- **Layout e rotas:** Layout raiz com `dynamic = 'force-dynamic'`; API routes com `dynamic = 'force-dynamic'` onde usam request/params.
- **Imagens:** Next/Image com `unoptimized` para URLs externas; data URLs (preview do esquema) usam `<img>`; containers com altura fixa e `sizes` onde se usa `fill`.

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-16*
