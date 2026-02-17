# Contrato Factory — Análise de Segurança

Documentação de segurança do contrato **Burn-to-Redeem Factory** (`contracts/src/factory.py`). Inclui pontos fortes, riscos identificados e recomendações.

**Referências:** [Especificação do contrato](contrato-factory.md) · [Implementação](../contracts/src/factory.py)

---

## 1. Resumo executivo

O contrato segue boas práticas de desenho (checks-effects-interactions, uso de `sp.as_nat`, autorizações explícitas) e não apresenta falhas críticas conhecidas. A criação de campanha é **atômica** (`create_and_deposit`): validação e taxa só são aplicadas quando toda a operação tem sucesso; depósito insuficiente é rejeitado (`INSUFFICIENT_REWARD_DEPOSIT`). O contrato exige **taxa exata** (`sp.amount == platform_fee`) — valores a mais ou a menos são rejeitados (`WRONG_FEE_AMOUNT`). O entrypoint `withdraw_excess_tez` permite ao admin sacar qualquer tez preso. O admin pode alterar a taxa e o próprio endereço de admin via `set_platform_fee` e `set_platform_wallet`. A lista `burn_token_ids` está limitada a no máximo 5 elementos (`BURN_TOKEN_IDS_MAX_5`). Permanecem pontos de design a documentar (confiança em FA2, `burn_token_ids` vazio = qualquer token).

---

## 2. Pontos fortes

### 2.1 Padrão checks-effects-interactions

Nos entrypoints `burn` e `redeem`, o storage é atualizado **antes** de qualquer chamada externa (`_fa2_transfer`). Isto reduz o risco de reentrância e garante que, se a transferência FA2 falhar, toda a transação reverte de forma consistente.

### 2.2 Proteção contra underflow

As subtrações usam `sp.as_nat` (ex.: créditos de redeem, `reward_balance`). Valores negativos não são possíveis; a operação falha de forma explícita em caso de subtração inválida.

### 2.3 Autorização explícita

- **withdraw:** apenas o criador da campanha (`sp.sender == campaign.creator`).
- **set_platform_fee**, **set_platform_wallet**, **set_community_wallet**, **withdraw_excess_tez:** apenas o `platform_wallet` (admin).
- Não existe um "admin" genérico além do definido no storage.

### 2.4 Self-burn bloqueado

O entrypoint `burn` impede que o próprio contrato seja o `from_` na queima (`SELF_BURN_FORBIDDEN`), evitando ciclos ou uso indevido.

### 2.5 Janela temporal e campanha encerrada

- Validação consistente de `start_time` e `end_time` em `burn` e `redeem`.
- Campanhas com `ended_at` definido rejeitam `burn`, `redeem` e novo `withdraw`.

### 2.6 Encerramento idempotente

Apenas uma das ações `withdraw` ou `claim_expired` pode ter sucesso por campanha: a primeira define `ended_at`; a segunda falha com `CAMPAIGN_ALREADY_CLOSED`.

### 2.7 Período de graça (claim_expired)

`claim_expired` só é permitido quando existe `end_time` e `sp.now >= end_time + GRACE_PERIOD` (3 dias), evitando que terceiros encerrem a campanha antes do tempo.

---

## 3. Riscos e recomendações

### 3.1 Depósito insuficiente — **Resolvido**

**Problema (antigo):** O criador podia depositar um valor inferior a `reward_amount`, deixando a campanha sem redeems possíveis mas com burns a acumular créditos.

**Estado atual:** Em `create_and_deposit` existe a validação `reward_deposit >= params.reward_amount` com erro `INSUFFICIENT_REWARD_DEPOSIT`. A criação é atômica: se falhar, o criador não paga taxa nem deposita tokens.

---

### 3.2 Tez em excesso em `create_and_deposit` — **Resolvido**

**Problema (antigo):** O contrato exigia `sp.amount >= platform_fee` e enviava apenas `platform_fee` para `platform_wallet`. Qualquer tez extra ficava preso no contrato.

**Estado atual:** O contrato agora exige **valor exato** (`assert sp.amount == platform_fee, "WRONG_FEE_AMOUNT"`). Qualquer valor diferente (mais ou menos) é rejeitado. Além disso, o entrypoint **`withdraw_excess_tez`** (admin-only) permite sacar qualquer tez que tenha ficado preso (por chamadas diretas on-chain, por exemplo).

---

### 3.3 Confiança nos contratos FA2 — **Informativo**

**Contexto:** O factory chama `transfer` em endereços definidos nos parâmetros da campanha (`burn_token_contract`, `reward_token_contract`). Se um deles for malicioso (ex.: callback para o factory), o comportamento pode ser imprevisível. Em Tezos isto é menos comum que em EVM, mas continua a ser uma dependência de confiança.

**Recomendação:** Documentar que apenas contratos FA2 conhecidos/verificados devem ser usados; opcionalmente manter uma whitelist de contratos no factory ou na documentação.

---

### 3.4 Uma campanha pendente por endereço — **N/A**

**Estado atual:** O fluxo de criação foi substituído por **`create_and_deposit`** atômico. Não existe `pending_campaigns`; a campanha só é criada quando toda a transação tem sucesso. Não há risco de sobrescrever pending nem de perder taxa por "segundo clique".

---

### 3.5 Admin e fee imutáveis — **Resolvido**

**Estado atual:** Existem os entrypoints **`set_platform_fee(new_fee)`** e **`set_platform_wallet(new_wallet)`**, restritos ao endereço atual em `platform_wallet`. O admin pode alterar a taxa e transferir o papel de admin para outro endereço (ex.: multisig) sem redeploy. A chave do admin só não tem recuperação se for perdida *antes* de chamar `set_platform_wallet` para um novo admin.

---

### 3.6 `burn_token_ids` vazio = qualquer `token_id` — **Design**

**Comportamento:** Se `burn_token_ids` for lista vazia, qualquer `token_id` é aceite no `burn` (apenas o `burn_token_contract` e `burn_amount` restringem). Pode ser intencional ("qualquer token deste contrato"), mas amplia a superfície de uso.

**Recomendação:** Documentar claramente; se for indesejado, considerar exigir `sp.len(params.burn_token_ids) > 0` em `create_and_deposit`.

---

## 4. Tabela de resumo

| Item                              | Severidade   | Estado / ação                                |
|-----------------------------------|-------------|---------------------------------------------|
| Depósito < reward_amount          | —           | **Resolvido** em `create_and_deposit`       |
| Tez em excesso em create_and_deposit | —        | **Resolvido** (taxa exata + `withdraw_excess_tez`) |
| Confiança em FA2                  | Informativo | Documentar / whitelist                       |
| Pending overwrite                 | —           | **N/A** (fluxo atômico)                     |
| Admin/fee imutáveis               | —           | **Resolvido** (`set_platform_fee`, `set_platform_wallet`) |
| burn_token_ids vazio              | Design      | Documentar ou restringir em create_and_deposit |
| burn_token_ids muito grande      | —           | **Resolvido** (`sp.len(burn_token_ids) <= 5`, erro `BURN_TOKEN_IDS_MAX_5`) |
| Admin define platform_wallet = contrato | Informativo | Tez enviado ao próprio contrato; admin pode recuperar com withdraw_excess_tez |

---

## 5. Revisão minuciosa por entrypoint

### 5.1 create_and_deposit

- **Ordem:** Checks → Effects (campaign criada, next_campaign_id++) → Interactions (sp.send, FA2 pull). CEI respeitado; se FA2 falhar, toda a transação reverte e o criador não paga.
- **platform_fee = 0:** Assert `sp.amount == platform_fee` exige 0 mutez; não há envio de tez. OK.
- **Overflow:** `next_campaign_id` é nat; em SmartPy/Michelson nat é de precisão arbitrária. Sem overflow prático.
- **Sobrescrita:** Cada campanha usa um id novo; não há reutilização de id.

### 5.2 burn

- **Ordem:** Checks → Effects (redeem_credits[key] += 1) → Interactions (pull do user para factory, depois factory para BURN_ADDRESS). CEI respeitado.
- **Reentrância:** FA2 TZIP-12 padrão não faz callback ao caller. Efeitos já aplicados antes das transferências; um callback malicioso veria estado já atualizado (ex.: em redeem, crédito já debitado). Sem vetor crítico identificado.
- **Self-burn:** Bloqueado com `SELF_BURN_FORBIDDEN`.
- **burn_token_ids muito grande:** O contrato exige `sp.len(params.burn_token_ids) <= 5` em `create_and_deposit` (erro `BURN_TOKEN_IDS_MAX_5`). Lista vazia (0) ou 1 a 5 IDs são aceites; mais de 5 rejeitado. Mitiga DoS por gas.

### 5.3 redeem

- **Underflow:** Uso de `sp.as_nat(credits - 1)` e `sp.as_nat(reward_balance - reward_amount)` após asserts que garantem valores suficientes. Sem underflow silencioso.
- **Cópia da campanha:** A campanha é lida, alterada em memória (reward_balance, ended_at, total_redeems) e escrita de volta com `self.data.campaigns[campaign_id] = campaign`. Correto.
- **Auto-close:** Quando `reward_balance` chega a 0, `ended_at = Some(sp.now)` impede novos burns/redeems. Consistente.
- **Concorrência:** Dois usuários com créditos e reward_balance = 1; o segundo redeem falha com `REWARD_EXHAUSTED`. Comportamento esperado.

### 5.4 withdraw

- **Autorização:** Apenas `campaign.creator`. Destino mode 0 = creator, 1 = community_wallet, 2 = BURN_ADDRESS. Mode inválido (> 2) falha com `INVALID_MODE`.
- **Campanha já encerrada:** `ended_at` definido → `CAMPAIGN_ALREADY_CLOSED`. Sem duplo withdraw.

### 5.5 claim_expired

- **Condições:** `ended_at` None, `end_time` obrigatório, `sp.now >= end_time + GRACE_PERIOD`. Campanhas sem end_time não podem ser reclamadas. Correto.
- **Destino:** Sempre `community_wallet`; não há parâmetro de destino (evita manipulação).

### 5.6 Admin (set_platform_fee, set_platform_wallet, set_community_wallet, withdraw_excess_tez)

- **Autorização:** Todas exigem `sp.sender == self.data.platform_wallet`.
- **set_platform_wallet(endereço do próprio contrato):** Tecnicamente possível. O tez enviado em taxas futuras iria para o contrato; o admin pode depois chamar `withdraw_excess_tez` (como o contrato seria “admin”, não — o admin é uma conta que chama; se admin passar o próprio contrato como platform_wallet, então o contrato receberia o tez e ninguém poderia chamar set_platform_fee etc. a partir do contrato. Na prática o admin passaria um endereço de conta. Risco é operacional: definir platform_wallet para um contrato que rejeita tez quebraria o envio de taxas. Documentado como responsabilidade do admin.)
- **withdraw_excess_tez:** Envia todo o saldo; assert `balance > 0` evita chamada inútil. OK.

### 5.7 Views

- **get_campaign:** Falha com `CAMPAIGN_NOT_FOUND` se id inexistente. Sem efeitos colaterais.
- **get_platform_fee, get_redeem_credits, get_next_campaign_id:** Somente leitura. OK.

### 5.8 Outros

- **Tez enviado sem entrypoint:** Fica no contrato; recuperável via `withdraw_excess_tez`.
- **Tipos e sp.cast:** Parâmetros são castados aos tipos esperados; reduz erros de interpretação.

---

## 6. Boas práticas aplicadas (resumo)

- Uso de tipos e `sp.cast` nos parâmetros dos entrypoints.
- Mensagens de erro fixas e identificáveis para integração e testes.
- Views somente leitura (`get_platform_fee`, `get_campaign`, `get_redeem_credits`, `get_next_campaign_id`) sem efeitos.
- Endereço de queima fixo e consensual: `tz1burnburnburnburnburnburnburjAYjjX`.
- Constante `GRACE_PERIOD` (259200 segundos = 3 dias) centralizada.
- Criação de campanha atômica (`create_and_deposit`): validação e cobrança só quando toda a operação tem sucesso.
- Admin configurável: `set_platform_fee`, `set_platform_wallet`, `set_community_wallet` restritos ao `platform_wallet`.
- Saque de tez preso: `withdraw_excess_tez` restrito ao admin.

---

## 7. Histórico

| Data       | Alteração |
|------------|-----------|
| 2025-02-16 | Versão inicial da análise de segurança. |
| 2025-02    | Atualização: create_and_deposit atômico; remoção de pending_campaigns; set_platform_fee e set_platform_wallet; depósito insuficiente e admin/fee resolvidos. |
| 2026-02-17 | Taxa exata (`WRONG_FEE_AMOUNT`), view `get_platform_fee`, entrypoint `withdraw_excess_tez`. Tez em excesso resolvido. |
