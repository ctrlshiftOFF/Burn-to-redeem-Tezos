# Roadmap de Implementação

Este documento descreve o plano de implementação em três fases (MVP on-chain → UX com BD → Analytics) e as opções de monetização no contrato (taxa fixa ao criar vs taxa percentual por burn).

---

## Visão geral

| Fase | Foco | BD | Links | Objetivo |
|------|------|-----|-------|-----------|
| **1** | Factory + UI básica | Não | `/burn/[campaign_id]` | Provar que o core funciona |
| **2** | UX layer | Sim (Supabase) | `/burn/[slug]` | Links bonitos |
| **3** | Analytics e features | Sim | — | Produto completo |

---

## Fase 1: MVP On-Chain

**Objetivo:** Provar que o core funciona sem depender de base de dados.

- **Desenvolver Factory Contract**  
  Contrato que permite criar campanhas (burn/redeem) via entrypoint; cada campanha identificada por `campaign_id` no storage do factory.

- **Deploy do factory na testnet**  
  Um único deploy do factory; os utilizadores criam campanhas chamando o factory (pagam tx, não um deploy novo).

- **UI básica**
  - Formulário para **criar campanha** (parâmetros enviados ao factory).
  - Interface de **burn/redeem** já existente, alimentada pelos dados da campanha lidos da chain (factory + `campaign_id`).

- **Links:** `/burn/[campaign_id]`  
  A app lê `campaign_id` da URL, consulta o factory na chain e mostra a página para essa campanha. Sem BD: a fonte de verdade é o contrato.

**Entregável:** Utilizador consegue criar campanha (tx no factory), partilhar link com `campaign_id`, e outros utilizadores conseguem queimar e resgatar.

**Roadmap detalhado (tarefas e ordem):** **[Roadmap Fase 1](./roadmap-fase-1.md)** — estado atual do projeto, 5 blocos (contrato → deploy → routing → UI burn/redeem → UI criar campanha), critérios de conclusão e checklist.

---

## Fase 2: UX Layer

**Objetivo:** Links bonitos e experiência de utilizador melhorada.

- **Setup Supabase** (plano gratuito até 500MB).

- **Criar tabela `campaigns`**  
  Campos relevantes: por exemplo `id`, `slug`, `factory_address`, `campaign_id` (on-chain), `creator_address`, `created_at`, metadados (nome, descrição, imagem).

- **Fluxo ao criar campanha**
  - Utilizador cria campanha (tx no factory, como na Fase 1).
  - A app (ou um backend) guarda na BD: `slug` (ex.: `evento-2025`), `factory_address`, `campaign_id` devolvido pelo factory.

- **Routing:** `/burn/[slug]`  
  - A app consulta a BD: “dá-me a campanha com este slug”.
  - Obtém `factory_address` e `campaign_id`.
  - Lê os dados da campanha na chain (factory) e mostra a mesma UI de burn/redeem.

**Entregável:** Links legíveis (`/burn/evento-2025`); a BD mapeia slug → contrato + campaign_id; a chain continua a ser a fonte de verdade para a lógica de burn/redeem.

---

## Fase 3: Analytics & Features

**Objetivo:** Produto completo com visibilidade para o criador.

- **Tabela `analytics_events`**  
  Eventos como: link aberto, burn iniciado, burn concluído, redeem concluído (e, se aplicável, campaign_id, timestamp, etc.).

- **Dashboard “Meus Schemas”**  
  Listagem das campanhas do utilizador (query à BD por `creator_address` ou equivalente).

- **Página de analytics por campanha**  
  Métricas por campanha (ex.: visualizações, queimas, resgates) a partir de `analytics_events` e dados on-chain quando necessário.

**Entregável:** Criador consegue ver e gerir as suas campanhas e acompanhar o desempenho de cada uma.

---

## Monetização no contrato (opções)

Duas abordagens possíveis para receita da plataforma; pode ser escolhida uma ou uma combinação (ex.: taxa fixa ao criar + taxa simbólica por burn).

### Opção 1: Taxa fixa ao criar campanha

O utilizador paga uma taxa em tez quando chama `create_campaign`; a plataforma recebe esse valor.

```python
# Pseudocódigo (estilo SmartPy / Michelson)
def create_campaign(params):
    sp.verify(sp.amount >= self.data.platform_fee)  # Ex: 5 tez
    sp.send(self.data.platform_wallet, sp.amount)
    # ... cria campanha no storage do factory
```

- **Vantagem:** Receita previsível por campanha; implementação simples.
- **Desvantagem:** Pode desincentivar a criação se a taxa for alta.

### Opção 2: Taxa percentual por burn/redeem

A plataforma recebe uma percentagem do valor (ou do reward) em cada operação de burn/redeem.

```python
# Pseudocódigo
def burn_and_redeem(campaign_id, tokens):
    # ... lógica de queima e cálculo do reward
    fee = sp.split_tokens(reward_amount, 2, 100)  # 2% fee
    sp.send(platform_wallet, fee)
    sp.send(user, reward_amount - fee)
```

- **Vantagem:** O criador só paga quando há uso; pode ser mais aceite.
- **Desvantagem:** Receita depende do volume; lógica do contrato um pouco mais complexa (e, em NFTs, “reward_amount” pode ser em tokens, não em tez — a fee pode ser em tez ou em token consoante o desenho).

---

## Resumo

| Item | Decisão |
|------|---------|
| **Modelo** | Factory (um contrato, muitas campanhas); link = factory + campaign_id na Fase 1. |
| **Fase 1** | Sem BD; links `/burn/[campaign_id]`; UI criar campanha + burn/redeem. |
| **Fase 2** | Supabase; tabela `campaigns`; links `/burn/[slug]`; BD mapeia slug → factory + campaign_id. |
| **Fase 3** | Analytics (tabela `analytics_events`), dashboard “Meus Schemas”, página de analytics por campanha. |
| **Monetização** | Opção 1 (taxa fixa ao criar) e/ou Opção 2 (taxa percentual por burn); a definir no desenho final do factory. |

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-16*
