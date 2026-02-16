# Contrato Factory — Especificação

Este documento descreve a estrutura e o comportamento do **contrato Factory** do Burn-to-Redeem: decisões de desenho, storage, entrypoints e fluxos. É a referência para implementação (SmartPy, LIGO ou outra) e para integração na app.

**Documentação de referência Tezos (uso com maestria):**

- **[Tezos Docs (GitLab)](https://gitlab.com/tezos/docs/-/tree/main/docs)** — Documentação oficial: smart contracts, entrypoints, storage, views, deploying.
- **[FA2 tokens \| Tezos Documentation](https://docs.tezos.com/architecture/tokens/FA2)** — Padrão FA2 (TZIP-12): `transfer`, `balance_of`, `update_operators`; ver [TZIP-12](https://gitlab.com/tezos/tzip/-/blob/master/proposals/tzip-12/tzip-12.md) para detalhes e erros.
- **[Smart contracts (GitLab)](https://gitlab.com/tezos/docs/-/tree/main/docs/smart-contracts)** — Entrypoints, storage, views, deploying, timelocks.

---

## 1. Modelo escolhido: depósito no factory

O **criador do schema deposita o token de recompensa no factory** para ativar a campanha. Assim:

- O factory é a **fonte única** dos rewards: não depende de chave privada do criador em backend nem de permissões de operador FA2.
- O redeem é **100% on-chain**: qualquer utilizador chama `redeem(campaign_id)` no factory; o factory transfere o token que já tem em custódia para o utilizador.

**Alternativa rejeitada:** o factory ter permissão de operador no FA2 do criador e fazer `transfer(from_=creator, ...)`. Exige gestão de operadores e depende do criador manter tokens na sua wallet.

### 1.1 Para onde vai o token a queimar? (decisão)

Há duas opções para o fluxo de queima:

| Opção | Fluxo | Vantagens | Desvantagens |
|-------|--------|-----------|---------------|
| **A) Utilizador envia para a burn wallet** | User faz transfer FA2 do token **diretamente** para `tz1burnburnburnburnburnburnburjAYjjX`. O factory não recebe o token. | Implementação simples no factory (não precisa receber tokens de burn). Queima “oficial” Tezos. | O factory **não sabe** on-chain quem queimou. Para ligar burn → redeem é preciso: (i) confiar que quem chama `redeem` queimou (sem verificação), ou (ii) um indexer/backend que observe transferências para a burn wallet e chame algo como `register_burn(campaign_id, user)` no factory. No caso (ii), há **atraso** e risco: o utilizador queima e o redeem pode falhar temporariamente (“ainda não elegível”) ou o register_burn pode nunca ser chamado. **Não há garantia forte de que o redeem não falha após a queima.** |
| **B) Utilizador envia para o factory** | User faz transfer FA2 do token **para o factory**. O factory recebe o token, regista “este endereço tem 1 crédito de redeem” e **reencaminha** o token para a burn wallet (queima real). Depois o user chama `redeem(campaign_id)`. | O factory **sabe** on-chain quem entregou o token; elegibilidade para redeem é **determinística**: só quem enviou (e o factory reencaminhou) tem crédito. **Redeem não falha após “queima”** (enviar ao factory), desde que haja `reward_balance` — e a app pode expor uma view `can_redeem(campaign_id, user)` ou o user verifica `reward_balance` antes de enviar. | O factory tem de implementar **receptor FA2** também para os **tokens a queimar** (além dos rewards) e lógica para reencaminhar para a burn wallet. |

**Decisão:** **Opção B — o utilizador envia o token a queimar para o factory.** O factory reencaminha para a burn wallet e atribui um **crédito de redeem** ao endereço do remetente. Assim:

- **Garantia:** O redeem **não falha** após o utilizador ter “queimado” (enviado ao factory), exceto se a campanha tiver ficado sem `reward_balance` (rewards esgotados). Esse caso pode ser mitigado na UI: a app pode consultar `reward_balance` e o número de créditos pendentes antes de o user enviar o token; ou o factory pode recusar **receber** o token de burn se já não houver reward disponível (evitando que o user perca o token sem poder resgatar).

---

## 2. Fluxos de alto nível

### 2.1 Criar campanha (ativar burn & redeem)

1. O criador configura a campanha (contrato/tokens a queimar, token de recompensa, limites, datas).
2. O criador **deposita** no factory a quantidade de reward tokens necessária (ex.: 100 unidades do token X).
3. O criador chama **`create_campaign(params)`** no factory (ou existe um passo único: criar campanha + depositar na mesma tx).
4. O factory valida os parâmetros, regista a campanha no storage com `campaign_id = next_campaign_id`, incrementa `next_campaign_id` e, se o depósito for na mesma entrypoint, credita os tokens no factory (custódia associada a essa campanha).
5. O criador recebe o `campaign_id` e pode partilhar o link `/burn/[campaign_id]`.

### 2.2 Burn (queima)

- O utilizador abre `/burn/[campaign_id]`; a app lê a campanha via view `get_campaign(campaign_id)`.
- A app mostra os tokens queimáveis (contrato + token_ids da campanha).
- O utilizador escolhe um token e assina um **transfer FA2** desse token **para o endereço do factory** (não para a burn wallet diretamente).
- O **factory** recebe o transfer (callback FA2): valida que o token e a quantidade correspondem à campanha, que a campanha está ativa e que existe `reward_balance` disponível (opcional: recusar receber se não houver reward, para evitar que o user fique com crédito sem poder resgatar). Em seguida:
  - **Reencaminha** o token recebido para o endereço de queima `tz1burnburnburnburnburnburnburjAYjjX` (queima real).
  - **Atribui 1 crédito de redeem** ao endereço do remetente para essa campanha (ex.: incrementa `redeem_credits_per_address[from_]`).
- Assim, o utilizador “queimou” (entregou ao factory, que queimou) e tem direito a exatamente um redeem, registado on-chain.

### 2.3 Redeem (resgate)

1. O utilizador chama **`redeem(campaign_id)`** no factory (`sp.sender` = utilizador).
2. O factory verifica: campanha existe, dentro da janela de tempo, limites `total_max` e `per_address_max` não excedidos, **o utilizador tem pelo menos 1 crédito de redeem** (`redeem_credits_per_address[sp.sender] >= reward_amount` em unidades de crédito), e `reward_balance >= reward_amount`.
3. O factory debita **1 crédito** do utilizador e debita `reward_amount` da **custódia da campanha**; faz **transfer FA2** do token de recompensa para o utilizador.
4. O factory atualiza os contadores (`total_redeems`, `redeems_per_address[sp.sender]`).

**Garantia:** Como o crédito de redeem só é atribuído quando o factory recebe (e queima) o token, o redeem **não falha** após a queima por falta de prova — só pode falhar se a campanha tiver ficado sem `reward_balance` (rewards esgotados). Para evitar isso, o factory pode recusar receber o token de burn quando `reward_balance < reward_amount` (ver §2.2).

---

## 3. Regras de elegibilidade para redeem

Com o modelo **“token a queimar enviado para o factory”** (§1.1), a elegibilidade é totalmente on-chain. O utilizador pode chamar `redeem(campaign_id)` com sucesso se e só se:

- A campanha **existe** e está **ativa** (entre `start_time` e `end_time`, se definidos).
- O **total de redeems** da campanha ainda não atingiu `total_max` (se `total_max > 0`).
- O **número de redeems já realizados** por esse endereço ainda não atingiu `per_address_max` (se `per_address_max > 0`).
- O utilizador tem **pelo menos 1 crédito de redeem** para esta campanha (`redeem_credits_per_address[user] >= 1`), ou seja, já enviou o token a queimar ao factory (que o reencaminhou para a burn wallet e creditou o user).
- Existe **reward disponível**: `reward_balance >= reward_amount`.

Não é necessária verificação off-chain (indexer ou confiança): o factory só atribui crédito quando recebe o token de burn e só permite redeem quando há crédito.

---

## 4. Storage do factory

### 4.1 Campos globais

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `campaigns` | `map(nat, campaign)` | Mapa de `campaign_id` → dados da campanha. |
| `next_campaign_id` | `nat` | Próximo id a atribuir; incrementado em cada `create_campaign`. |
| `platform_fee` | `mutez` | (Opcional) Taxa em tez para criar campanha. |
| `platform_wallet` | `address` | (Opcional) Endereço que recebe a taxa. |

### 4.2 Estrutura de uma campanha (`campaign`)

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `creator` | `address` | Criador da campanha. |
| **Burn** | | |
| `burn_token_contract` | `address` | Contrato FA2 dos tokens que podem ser queimados. |
| `burn_token_ids` | `list(nat)` | Lista de token_id aceites; vazia = todos os tokens da coleção (a app pode interpretar; no contrato pode ser “qualquer” ou lista explícita). |
| `burn_amount` | `nat` | Quantidade a queimar por redeem (ex.: 1). |
| **Reward (custódia no factory)** | | |
| `reward_token_contract` | `address` | Contrato FA2 do token de recompensa. |
| `reward_token_id` | `nat` | Token ID da recompensa. |
| `reward_amount` | `nat` | Quantidade a dar por redeem (ex.: 1). |
| `reward_balance` | `nat` | Quantidade em custódia no factory para esta campanha (depositada pelo criador; debitada em cada redeem). |
| **Tempo e limites** | | |
| `start_time` | `optional(timestamp)` | Início da janela (nenhum = sem limite). |
| `end_time` | `optional(timestamp)` | Fim da janela (nenhum = sem limite). |
| `total_max` | `nat` | Máximo global de redeems (0 = ilimitado, ou limitado pelo `reward_balance`). |
| `per_address_max` | `nat` | Máximo de redeems por endereço (0 = ilimitado). |
| **Contadores e créditos** | | |
| `total_redeems` | `nat` | Número total de redeems já feitos nesta campanha. |
| `redeems_per_address` | `map(address, nat)` | Número de redeems já realizados por endereço (para aplicar `per_address_max`). |
| `redeem_credits_per_address` | `map(address, nat)` | Créditos de redeem pendentes por endereço: incrementado quando o factory **recebe** o token a queimar (e reencaminha para a burn wallet); debitado quando o utilizador chama `redeem`. |

Metadados (nome, descrição, imagem) podem ficar fora do contrato (app/BD na Fase 2) ou num campo `metadata : bytes` (ex.: IPFS) se se quiser on-chain.

---

## 5. Depósito de rewards no factory

O factory deve **receber** os tokens FA2 do criador e associá-los à campanha. **O depósito na campanha é o trigger que valida a criação da campanha:** a campanha só fica ativa/registada quando o factory recebe o reward; sem depósito, não há campanha utilizável.

### 5.1 Depósito como trigger da criação

**Decisão:** A criação da campanha é validada pelo **depósito do reward na mesma operação** (mesma tx ou mesma batch). O fluxo coerente é:

1. O criador prepara os parâmetros da campanha e faz um **transfer FA2** dos tokens de recompensa **para o factory** (token e quantidade que serão o reward da campanha).
2. O factory recebe o transfer no seu **handler FA2** (callback de `transfer`). O handler interpreta: “transfer de token de reward do tipo X do endereço Y → criar nova campanha com estes dados e `reward_balance = amount recebido`”. Para isso, o criador terá chamado antes (na mesma batch) um entrypoint do factory, por exemplo **`create_campaign(params)`**, que regista “próximo transfer do sender para o token (reward_token_contract, reward_token_id) será a campanha com estes params”. Ao processar esse transfer, o factory cria a campanha com `campaign_id = next_campaign_id`, credita `reward_balance` com o amount recebido, e incrementa `next_campaign_id`. Assim, **o depósito é literalmente o trigger**: sem transfer de reward, não há nova entrada em `campaigns`.

Vantagens: não existe campanha com `reward_balance = 0` à espera de depósito; a fonte de verdade é “campanha existe ↔ factory detém reward para essa campanha”. A implementação concreta (como associar o transfer aos params da campanha na mesma batch) depende da linguagem e da ordem de chamadas (ex.: `create_campaign` em primeiro lugar com params, depois transfer FA2; o factory guarda temporariamente os params e aplica-os ao receber o transfer).

**Recomendação de implementação:** A campanha só é registada quando o factory recebe o reward; documentar a ordem exata de chamadas na batch (ex.: `create_campaign(params)` + transfer FA2) e como o factory associa o transfer aos params para criar a entrada em `campaigns` com `reward_balance` já preenchido.

---

## 6. Entrypoints

### 6.1 `create_campaign(params)`

- **Quem chama:** criador (pode ser verificado: `sp.sender == params.creator` ou `sp.sender` é o criador).
- **Parâmetros:** todos os campos da campanha exceto `reward_balance`, `total_redeems`, `redeems_per_address` e `redeem_credits_per_address` (estes inicializados a 0 ou mapa vazio). O depósito do reward é feito na mesma batch (transfer FA2 para o factory).
- **Comportamento:**
  - Valida parâmetros (endereços, `start_time` < `end_time` se ambos presentes, etc.).
  - Verifica `sp.amount >= platform_fee` e envia `platform_fee` para `platform_wallet`.
  - Cria entrada em `campaigns` com key `next_campaign_id`, valores passados, contadores a 0, `redeem_credits_per_address` vazio, e `reward_balance` com o amount recebido no transfer da mesma batch.
  - Incrementa `next_campaign_id`.
  - Emite evento ou devolve `campaign_id` (conforme linguagem).

### 6.2 `redeem(campaign_id)`

- **Quem chama:** utilizador que vai receber o reward (`sp.sender`).
- **Comportamento:**
  - Lê a campanha; falha se não existir.
  - Verifica janela de tempo (`start_time` / `end_time`).
  - Verifica `total_redeems < total_max` (se `total_max > 0`).
  - Verifica `redeems_per_address[sp.sender] < per_address_max` (se `per_address_max > 0`).
  - Verifica **`redeem_credits_per_address[sp.sender] >= 1`** (tem crédito por ter enviado o token a queimar ao factory).
  - Verifica `reward_balance >= reward_amount`.
  - Faz **transfer FA2** do factory para `sp.sender`: token `reward_token_contract`, `reward_token_id`, quantidade `reward_amount`. O factory deve ter implementado a parte de **envio** FA2 (operator ou detentor dos tokens).
  - Subtrai `reward_amount` de `reward_balance` e **1** de `redeem_credits_per_address[sp.sender]`.
  - Incrementa `total_redeems` e `redeems_per_address[sp.sender]`.

### 6.3 FA2 receiver (callback / transfer handler)

O factory implementa o **receptor FA2** (handler de `transfer`) e trata dois casos:

1. **Transfer de token de recompensa (do criador para o factory):** o factory associa o transfer à campanha cuja criação foi iniciada na mesma batch (ex.: params guardados temporariamente após `create_campaign(params)`); credita `reward_balance` com o amount recebido e regista a campanha (ver §5.1).

2. **Transfer de token a queimar (do utilizador para o factory):** o factory identifica a campanha para a qual o token é válido (`burn_token_contract` e `burn_token_id` em `burn_token_ids` ou política “todos aceites”). Valida: campanha ativa, `reward_balance >= reward_amount` (opcional: **rejeitar** o transfer se não houver reward, para evitar crédito sem direito a resgate). Em seguida: **reencaminha** o token para o endereço de queima `tz1burnburnburnburnburnburnburjAYjjX` e incrementa `redeem_credits_per_address[from_]` para essa campanha.

---

## 7. Views / getters

### `get_campaign(campaign_id) : campaign`

- **Tipo:** view (apenas lê storage; sem custo para o utilizador).
- **Retorno:** estrutura completa da campanha (todos os campos de `campaign`), para a app mostrar a UI e saber contratos, token_ids, limites e saldo disponível.

### (Opcional) `get_redeem_credits(campaign_id, address) : nat`

- **Tipo:** view.
- **Retorno:** número de créditos de redeem pendentes desse endereço para a campanha (`redeem_credits_per_address[address]`). A app pode usar para mostrar “tens X resgates disponíveis” e para evitar que o utilizador envie o token de burn quando já não há `reward_balance` (ou o factory recusa na entrada).

---

## 8. Resumo de decisões

| Tópico | Decisão |
|--------|---------|
| **Quem detém os rewards** | O criador deposita os tokens de recompensa no factory; o factory guarda em custódia por campanha. |
| **Para onde vai o token a queimar** | O utilizador envia o token **para o factory**; o factory reencaminha para a burn wallet e atribui 1 crédito de redeem ao remetente. |
| **Burn** | Transfer FA2 do utilizador **para o factory**; o factory recebe (callback FA2), reencaminha para `tz1burn...` e credita `redeem_credits_per_address[user]`. |
| **Redeem** | Entrypoint `redeem(campaign_id)` no factory; exige crédito de redeem; factory transfere do seu saldo FA2 para o utilizador e debita o crédito. |
| **Garantia “redeem não falha após queima”** | Só quem enviou o token ao factory tem crédito; o redeem só pode falhar por rewards esgotados (`reward_balance`). factory recusa receber token de burn se `reward_balance < reward_amount`. |
| **Elegibilidade** | Janela de tempo, `total_max`, `per_address_max`, `reward_balance`, e **`redeem_credits_per_address[user] >= 1`** (on-chain, sem indexer). |
| **Depósito (rewards)** | Depósito na mesma batch que `create_campaign`; o transfer de reward é o trigger que valida a criação da campanha (§5.1). |

---

## 9. Segurança e uso do factory com maestria

Para manter o fluxo **o mais seguro possível** e alinhado à documentação oficial Tezos, a implementação do factory deve seguir as regras abaixo. Consultar [Tezos Docs (GitLab)](https://gitlab.com/tezos/docs/-/tree/main/docs) e [FA2 \| Tezos Documentation](https://docs.tezos.com/architecture/tokens/FA2) para padrões e detalhes.

### 9.1 Invariantes e ordem de operações (checks–effects–interactions)

- **Antes de qualquer chamada externa** (ex.: FA2 `transfer` para enviar reward ou reencaminhar token de burn), o factory deve **atualizar o seu storage** (debitar créditos, `reward_balance`, incrementar contadores). Padrão: **checks** (validações) → **effects** (alterações ao storage) → **interactions** (chamadas a outros contratos). Assim reduz-se o risco de reentrância e de estado inconsistente se a chamada externa falhar depois.
- Em `redeem(campaign_id)`: validar tudo, debitar `redeem_credits_per_address[sender]` e `reward_balance`, incrementar contadores; **só depois** chamar o FA2 para transferir o reward para o utilizador.
- No handler de **receção** do token de burn: validar campanha e token; **só depois** de creditar `redeem_credits_per_address[from_]` (effect), fazer o **transfer** do token para a burn wallet (interaction). Assim, se o reenvio falhar, o factory pode reverter a tx inteira (não fica com crédito atribuído sem queima efetiva).

### 9.2 Rejeição obrigatória de receção quando não há reward

- O factory **deve recusar** aceitar um transfer de **token a queimar** quando, para a campanha identificada, `reward_balance < reward_amount`. Caso contrário, o utilizador fica com crédito de redeem sem poder resgatar (token queimado sem contrapartida). Implementar esta verificação no handler FA2 que processa tokens de burn e falhar a operação (revert) se a condição não se verificar.

### 9.3 Endereço de queima oficial

- Usar o endereço de queima **oficial** da Tezos: `tz1burnburnburnburnburnburnburjAYjjX` (constante no código; não aceitar como parâmetro configurável para evitar desvios). Referência: convenção Tezos para burn de tokens/endereços.

### 9.4 FA2: receptor e envio conforme TZIP-12

- O factory é **destinatário** de transferências FA2 (rewards do criador; tokens a queimar dos utilizadores). Conforme o padrão FA2 usado na rede (TZIP-12 e possíveis extensões como transfer hooks), o factory deve implementar o **receptor** esperado pelo contrato de tokens (ex.: entrypoint chamado pelo token contract em transferências para o factory). Consultar [TZIP-12](https://gitlab.com/tezos/tzip/-/blob/master/proposals/tzip-12/tzip-12.md) e a documentação do contrato FA2 concreto (objkt, etc.) para a assinatura exata (e.g. `tokens_received` ou callback de `transfer`).
- Ao **enviar** tokens (reward para o utilizador; token de burn para a burn wallet), o factory age como detentor dos tokens e chama o entrypoint `transfer` do respetivo contrato FA2 com os parâmetros corretos (lista de `from_`/`to_`/`token_id`/`amount`). Garantir que os erros FA2 definidos em TZIP-12 são tratados (ex.: `FA2_INSUFFICIENT_BALANCE`) e que a tx falha de forma clara em caso de insucesso.

### 9.5 Validações obrigatórias

- **create_campaign:** verificar que `creator` é o `sp.sender`; que `start_time` e `end_time` (se presentes) são consistentes (`start_time < end_time`); que endereços de contratos são válidos; que `burn_amount` e `reward_amount` são > 0; que não se excede um limite razoável de tamanho de `burn_token_ids` (evitar abuso de gas/storage).
- **Receção de token de burn:** verificar que existe **exatamente uma** campanha que aceita esse `(burn_token_contract, burn_token_id)` (e quantidade >= `burn_amount`); que a campanha está ativa (janela de tempo); que `reward_balance >= reward_amount`; que o remetente não é o contrato factory (evitar auto-atribuição).
- **redeem:** verificar que `campaign_id` existe; que a campanha está ativa; que `redeem_credits_per_address[sender] >= 1` e `reward_balance >= reward_amount`; que `total_max` e `per_address_max` não estão excedidos.

### 9.6 Views sem efeitos secundários

- As views (`get_campaign`, `get_redeem_credits`) devem ser **puras**: apenas leitura do storage, sem alterações de estado nem chamadas que possam falhar por efeitos externos. Assim a app e os utilizadores podem consultar dados sem custo e sem risco de falha inesperada.

### 9.7 Gas e reentrância

- O handler que recebe o token de burn e **reencaminha** para a burn wallet faz duas “interações” (receber + enviar). Garantir que o consumo de gas fica dentro dos limites do bloco; se necessário, documentar limites de tamanho de storage por campanha (ex.: `burn_token_ids` limitado) para evitar que uma campanha com muitos token_ids torne a execução inviável. Evitar chamadas recursivas ao próprio factory (ex.: o factory não deve chamar um entrypoint seu dentro do mesmo callback).

---

Este documento deve ser atualizado quando a implementação fixar detalhes (ex.: formato exato dos parâmetros em Michelson, convenção de “todos os tokens” para `burn_token_ids`, e callback FA2).

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-16*
