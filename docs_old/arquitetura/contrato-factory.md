# Contrato Factory — Especificação

Especificação do **contrato Factory** do Burn-to-Redeem Tezos. Referência única para implementação e integração. Reflecte o estado actual do contrato (`contracts/src/factory.py`) e identifica claramente o que está planeado.

**Referências:**
[Tezos Docs](https://gitlab.com/tezos/docs/-/tree/main/docs) · [FA2 / TZIP-12](https://docs.tezos.com/architecture/tokens/FA2) · [TZIP-12 spec](https://gitlab.com/tezos/tzip/-/blob/master/proposals/tzip-12/tzip-12.md) · [Análise de segurança](contrato-factory-seguranca.md)

---

## 1. Modelo de funcionamento

O factory funciona como **custódia central** de tokens de recompensa e **intermediário** na queima de tokens.

- O **criador** deposita tokens de recompensa no factory para activar uma campanha.
- O **utilizador** chama `burn` no factory; o factory puxa o token do utilizador, reencaminha-o para o endereço de queima e atribui um crédito de redeem.
- O **utilizador** chama `redeem`; o factory transfere o token de recompensa da sua custódia para o utilizador.

Tudo é on-chain. Não há dependência de indexer, backend, ou chave privada do criador após o depósito.

---

## 2. Papéis

| Papel | Descrição |
|-------|-----------|
| **Criador** | Cria a campanha, deposita os tokens de recompensa, configura parâmetros (tokens a queimar, limites, datas). |
| **Utilizador** | Queima tokens e resgata as recompensas. |

---

## 3. Fluxos

### 3.1 Criar campanha

1. O criador aprova o factory como **operador FA2** para o token de recompensa (se ainda não o fez).
2. O criador chama **`create_and_deposit(params)`** numa única transação, enviando `sp.amount == platform_fee` (taxa exata). Os parâmetros incluem todo o schema da campanha e **`reward_deposit`** (quantidade de tokens de recompensa a depositar).
3. O factory valida tudo (params, taxa, `reward_deposit >= reward_amount`), cria a campanha em `campaigns[next_campaign_id]`, envia a taxa para `platform_wallet` e puxa os tokens de recompensa do criador para a sua custódia.

A criação é **atómica**: se qualquer passo falhar (validação, transferência FA2), a transação reverte e o criador não paga nada. Não existe estado “pendente”; a campanha só aparece no storage quando a chamada tem sucesso.

### 3.2 Burn (queima)

1. O utilizador aprova o factory como **operador FA2** para o token a queimar (se ainda não o fez).
2. O utilizador chama **`burn(campaign_id, token_id)`** no factory.
3. O factory valida (campanha activa, token aceite, reward disponível), atribui **1 crédito de redeem** ao utilizador, puxa o token e reencaminha-o para `tz1burnburnburnburnburnburnburjAYjjX`.

O factory recusa a operação se `reward_balance < reward_amount`, evitando que o utilizador fique com crédito sem poder resgatar. O criador deve ter aprovado o factory como operador FA2 antes de `create_and_deposit`.

### 3.3 Redeem (resgate)

1. O utilizador chama **`redeem(campaign_id)`**.
2. O factory verifica elegibilidade (ver §4), debita 1 crédito e `reward_amount` do saldo da campanha, e transfere o token de recompensa para o utilizador.

### 3.4 Encerramento de campanha

Existem 3 formas de uma campanha encerrar:

| Situação | O que acontece |
|----------|----------------|
| **Tempo acaba** | `end_time` passou. Inicia o GRACE_PERIOD (3 dias). O criador pode chamar `withdraw` e escolher o destino dos tokens restantes. Se não agir, qualquer pessoa pode chamar `claim_expired` e os tokens vão para a `community_wallet`. |
| **Criador encerra** | O criador chama `withdraw` a qualquer momento (antes ou depois de `end_time`). Escolhe uma das 3 opções de destino. A campanha é marcada como encerrada. |
| **Tokens acabam** | O último `redeem` zera `reward_balance`. A campanha é automaticamente marcada como encerrada (`ended_at = sp.now`). Não há withdraw (saldo é 0). |

### 3.5 Withdraw — implementado

Entrypoint para o criador encerrar a campanha e definir o destino dos tokens restantes. Só o criador da campanha pode chamar. A campanha não pode já estar encerrada (`ended_at` deve ser `None`).

3 modos (parâmetro `mode : nat`):

| Mode | Destino | Descrição |
|:---:|---------|-----------|
| 0 | **Wallet do criador** | Tokens voltam para o criador. |
| 1 | **Community wallet** | Tokens vão para `community_wallet`. |
| 2 | **Queima** | Tokens vão para `tz1burnburnburnburnburnburnburjAYjjX`. Irreversível. |

Em todos os modos: `reward_balance` vai a 0, `ended_at` é definido. Burns subsequentes são rejeitados (`CAMPAIGN_CLOSED`).

### 3.6 Claim expired — implementado

Se o criador não fizer withdraw dentro de **3 dias (259200s)** após `end_time`, **qualquer pessoa** pode chamar `claim_expired(campaign_id)`. Os tokens restantes são transferidos para a `community_wallet`.

Condições: `ended_at` é `None` (criador não agiu), `end_time` existe e `sp.now >= end_time + 3 dias`. Campanhas sem `end_time` ou já encerradas não podem ser reclamadas.

---

## 4. Regras de elegibilidade para redeem

O utilizador pode chamar `redeem(campaign_id)` com sucesso se e só se:

1. A campanha **existe** e está **activa** (dentro de `start_time`–`end_time`, se definidos).
2. `total_redeems < total_max` (se `total_max > 0`).
3. `redeems[campaign_id, sender] < per_address_max` (se `per_address_max > 0`).
4. `redeem_credits[campaign_id, sender] >= 1` (já queimou pelo menos um token).
5. `reward_balance >= reward_amount` (há recompensa disponível).

Tudo verificado on-chain. Sem necessidade de indexer.

---

## 5. Storage

### 5.1 Campos globais (implementados)

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `campaigns` | `big_map(nat, campaign)` | Campanhas ativas, indexadas por `campaign_id`. |
| `next_campaign_id` | `nat` | Próximo id a atribuir. |
| `redeem_credits` | `big_map((campaign_id, address), nat)` | Créditos de redeem por utilizador por campanha. Chave composta (flat) para evitar nested big_maps. |
| `redeems` | `big_map((campaign_id, address), nat)` | Número de redeems realizados por utilizador por campanha. Chave composta (flat). |
| `platform_fee` | `mutez` | Taxa cobrada em `create_and_deposit`. Configurável via `set_platform_fee` (apenas admin). |
| `platform_wallet` | `address` | Endereço que recebe a taxa e que pode chamar os entrypoints de admin. Configurável via `set_platform_wallet` (apenas o admin atual). |
| `community_wallet` | `address` | Endereço da wallet da comunidade. Recebe tokens via withdraw (mode 1) e claim_expired. Configurável via `set_community_wallet`. |

### 5.3 Estrutura de uma campanha (`campaign`)

| Campo | Tipo | Implementado | Descrição |
|-------|------|:---:|-----------|
| `creator` | `address` | Sim | Endereço do criador. |
| `burn_token_contract` | `address` | Sim | Contrato FA2 dos tokens que podem ser queimados. |
| `burn_token_ids` | `list(nat)` | Sim | Token IDs aceites (máx. 5). Lista vazia = todos aceites. |
| `burn_amount` | `nat` | Sim | Quantidade a queimar por burn (ex.: 1). |
| `reward_token_contract` | `address` | Sim | Contrato FA2 do token de recompensa. |
| `reward_token_id` | `nat` | Sim | Token ID da recompensa. |
| `reward_amount` | `nat` | Sim | Quantidade a entregar por redeem (ex.: 1). |
| `reward_balance` | `nat` | Sim | Saldo de recompensas em custódia (debitado em cada redeem). |
| `start_time` | `option(timestamp)` | Sim | Início da janela. `None` = sem limite. |
| `end_time` | `option(timestamp)` | Sim | Fim da janela. `None` = sem limite. |
| `total_max` | `nat` | Sim | Máximo global de redeems. 0 = ilimitado. |
| `per_address_max` | `nat` | Sim | Máximo de redeems por endereço. 0 = ilimitado. |
| `total_redeems` | `nat` | Sim | Contador de redeems realizados. |
| `ended_at` | `option(timestamp)` | Sim | Quando a campanha foi encerrada (withdraw/claim_expired). `None` = activa. Bloqueia novos burns. |

---

## 6. Entrypoints

### 6.1 `create_and_deposit(params)` — implementado

**Quem chama:** criador (deve ter aprovado o factory como operador FA2 para o token de recompensa).

**Parâmetros:** `burn_token_contract`, `burn_token_ids`, `burn_amount`, `reward_token_contract`, `reward_token_id`, `reward_amount`, **`reward_deposit`** (quantidade de tokens a depositar), `start_time`, `end_time`, `total_max`, `per_address_max`.

**Tez:** `sp.amount == platform_fee` (taxa exata cobrada nesta transação; qualquer valor diferente é rejeitado com `WRONG_FEE_AMOUNT`).

**Comportamento (atómico):**
1. Valida `burn_amount > 0`, `reward_amount > 0`, `reward_deposit > 0`, `reward_deposit >= reward_amount`, `start_time < end_time` (se definidos), `sp.amount == platform_fee`, `sp.len(burn_token_ids) <= 5`.
2. Cria a campanha em `campaigns[next_campaign_id]` com `reward_balance = reward_deposit` e contadores a 0. Incrementa `next_campaign_id`.
3. Envia `platform_fee` para `platform_wallet` (se > 0).
4. Puxa os tokens de recompensa do criador via FA2 `transfer(from_=sender, to_=factory)` com quantidade `reward_deposit`.

Se qualquer passo falhar, a transação reverte; o criador não paga taxa nem perde tokens.

### 6.2 `burn(campaign_id, token_id)` — implementado

**Quem chama:** utilizador (deve ter aprovado o factory como operador FA2).

**Comportamento:**
1. Valida: campanha existe, janela de tempo activa, `token_id` aceite, `reward_balance >= reward_amount`, `sender != factory`.
2. **Efeitos:** incrementa `redeem_credits[campaign_id, sender]`.
3. **Interacções:** puxa o token do utilizador (`transfer from_=sender to_=factory`) e reencaminha para `tz1burnburnburnburnburnburnburjAYjjX`.

### 6.3 `redeem(campaign_id)` — implementado

**Quem chama:** utilizador.

**Comportamento:**
1. Valida: campanha existe, janela de tempo, `total_max`, `per_address_max`, `credits >= 1`, `reward_balance >= reward_amount`.
2. **Efeitos:** debita 1 crédito, debita `reward_amount` de `reward_balance`, incrementa `total_redeems` e `redeems[campaign_id, sender]`. Se `reward_balance` chega a 0, define `ended_at = sp.now` (auto-close).
3. **Interações:** transfere token de recompensa do factory para o utilizador.

### 6.4 `withdraw(campaign_id, mode)` — implementado

**Quem chama:** criador da campanha (`campaign.creator`).

**Parâmetros:** `campaign_id : nat`, `mode : nat` (0–2).

**Pré-condições:** campanha existe, `sp.sender == campaign.creator`, `reward_balance > 0`, `ended_at` é `None`.

**Comportamento:**
1. Mode 0 (`to_creator`): destino = criador.
2. Mode 1 (`to_community`): destino = `community_wallet`.
3. Mode 2 (`burn_remaining`): destino = `tz1burnburnburnburnburnburnburjAYjjX`.
4. Efeitos: `reward_balance = 0`, `ended_at = sp.now`.
5. Interação: transfer FA2 do factory para o destino.

### 6.5 `claim_expired(campaign_id)` — implementado

**Quem chama:** qualquer pessoa.

**Pré-condições:** campanha existe, `reward_balance > 0`, `ended_at` é `None`, `end_time` existe, `sp.now >= end_time + 259200`.

**Comportamento:**
1. Efeitos: `reward_balance = 0`, `ended_at = sp.now`.
2. Interação: transfer FA2 do factory para `community_wallet`.

### 6.6 `set_platform_fee(new_fee)` — implementado

**Quem chama:** admin (`platform_wallet`).

Atualiza `platform_fee` no storage. Apenas o endereço atual em `platform_wallet` pode chamar.

### 6.7 `set_platform_wallet(new_wallet)` — implementado

**Quem chama:** admin (endereço atual em `platform_wallet`).

Atualiza `platform_wallet` no storage (transfere o papel de admin para outro endereço).

### 6.8 `set_community_wallet(new_wallet)` — implementado

**Quem chama:** admin (`platform_wallet`).

Define `community_wallet` no storage global.

### 6.9 `withdraw_excess_tez()` — implementado

**Quem chama:** admin (`platform_wallet`).

**Pré-condições:** `sp.sender == platform_wallet`, saldo de tez do contrato > 0.

**Comportamento:** envia todo o saldo de tez do contrato para `platform_wallet`. Útil para recuperar tez que ficou preso no contrato (por exemplo, de chamadas diretas on-chain que enviaram excesso). Se o saldo for 0, falha com `NO_EXCESS_TEZ`.

---

## 7. Views

| View | Parâmetros | Retorno | Descrição |
|------|------------|---------|-----------|
| `get_platform_fee` | — | `mutez` | Taxa atual da plataforma. A UI deve ler esta view antes de submeter `create_and_deposit`. |
| `get_campaign` | `campaign_id : nat` | `campaign` | Dados completos da campanha. |
| `get_redeem_credits` | `campaign_id : nat, address : address` | `nat` | Créditos de redeem pendentes. |
| `get_next_campaign_id` | — | `nat` | Próximo `campaign_id`. |

Todas são puras (leitura de storage, sem efeitos).

---

## 8. Segurança

### 8.1 Checks–effects–interactions

Toda a lógica segue: **validações** → **alterações ao storage** → **chamadas externas** (FA2 transfers). Minimiza risco de reentrância e de estado inconsistente.

### 8.2 Rejeição de burn sem reward

O factory recusa `burn` quando `reward_balance < reward_amount`. O utilizador nunca fica com crédito sem poder resgatar (excepto se outro utilizador resgatar primeiro — race condition natural).

### 8.3 Endereço de queima

Constante hardcoded: `tz1burnburnburnburnburnburnburjAYjjX`. Não é configurável.

### 8.4 FA2 — modelo pull

O factory usa o modelo **pull**: age como operador FA2 e chama `transfer(from_=user/creator, to_=factory)` diretamente. Não implementa receptor/callback FA2. O utilizador deve aprovar o factory como operador antes de `burn`; o criador deve aprovar antes de `create_and_deposit`.

### 8.5 Validações

| Entrypoint | Validações |
|------------|-----------|
| `create_and_deposit` | `burn_amount > 0`, `reward_amount > 0`, `reward_deposit > 0`, `reward_deposit >= reward_amount`, `start_time < end_time` (se definidos), `sp.amount == platform_fee`, `sp.len(burn_token_ids) <= 5`. |
| `burn` | Campanha existe, `ended_at` é `None`, janela ativa, `token_id` aceite, `reward_balance >= reward_amount`, `sender != factory`. |
| `redeem` | Campanha existe, janela ativa, `total_max`, `per_address_max`, `credits >= 1`, `reward_balance >= reward_amount`. Auto-close se `reward_balance` chega a 0. |
| `withdraw` | Campanha existe, `sender == creator`, `reward_balance > 0`, `ended_at` é `None`. Mode 0–2. |
| `claim_expired` | Campanha existe, `reward_balance > 0`, `ended_at` é `None`, `end_time` existe, `sp.now >= end_time + 259200`. |
| `set_platform_fee` / `set_platform_wallet` / `set_community_wallet` | `sender == platform_wallet`. |
| `withdraw_excess_tez` | `sender == platform_wallet`, `sp.balance > 0`. |

### 8.6 Big maps flat

`redeem_credits` e `redeems` usam chave composta `(campaign_id, address)` em vez de mapas aninhados dentro de `campaign`. O protocolo Tezos proíbe nested big_maps; esta estrutura flat evita o problema e permite acesso eficiente.

---

## 9. Resumo do que está implementado vs. planeado

| Funcionalidade | Estado |
|----------------|--------|
| `create_and_deposit` (criação atómica com taxa e depósito) | Implementado |
| `burn` | Implementado |
| `redeem` | Implementado |
| `get_platform_fee` / `get_campaign` / `get_redeem_credits` / `get_next_campaign_id` | Implementado |
| `withdraw` (3 modos: to_creator, to_community, burn_remaining) | Implementado |
| `claim_expired` (auto-transfer para community wallet após 3 dias) | Implementado |
| Auto-close quando `reward_balance` chega a 0 (no `redeem`) | Implementado |
| `set_platform_fee` / `set_platform_wallet` / `set_community_wallet` | Implementado |
| Campo `ended_at` na campanha | Implementado |
| `withdraw_excess_tez` (saque de tez preso no contrato) | Implementado |
| Storage sem `pending_campaigns` (fluxo atómico) | Implementado |

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
