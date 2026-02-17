# Fluxo UI ↔ Factory

Este documento descreve o **estado atual** da UI e o fluxo com o contrato Factory Burn-to-Redeem (implementado).

---

## 1. Estado atual (implementado)

### 1.1 Rotas

| Rota        | Componente           | Fonte de dados |
|------------|----------------------|----------------|
| `/`        | BurnRedeemInterface  | localStorage (simulation scheme) **ou** contexto Tezos (mock) **ou** NFTs de exemplo |
| `/create`  | Wizard (Create)       | Formulário → submit chama **Factory** `create_and_deposit` (taxa via `get_platform_fee`); "Simular" grava no localStorage e redireciona para `/` |
| **`/burn/[campaign_id]`** | Página de campanha | **get_campaign** no Factory; tokens queimáveis via TzKT ou **fallback RPC** (ex.: Shadownet); burn/redeem via **factory.burn** e **factory.redeem** |

### 1.2 Create (wizard)

- **Dados que recolhe:** coleção/tokens a queimar, token de recompensa (mesmo contrato FA2 permitido; tokens de burn não são selecionáveis como reward), limites, datas, burn_amount, reward_amount, reward_deposit, nome/descrição/imagem.
- **Submit:** chama o **Factory** com `create_and_deposit(params)` com `amount = get_platform_fee()`; após confirmação, mostra o link `/burn/[campaign_id]`.

- **“Simular página Burn-to-Redeem”:** monta um `SimulationScheme`, grava em `localStorage` e redireciona para `/`.

### 1.3 BurnRedeemInterface (home)

- **Fonte de dados (por ordem de prioridade):**
  1. `getSimulationScheme()` (localStorage) → usa `scheme.burnTokens` e `scheme.rewardToken` para os painéis.
  2. Se não houver esquema: `burnableTokens` / `redeemableTokens` do contexto (mock).
  3. Se não houver nada: NFTs de exemplo (placekitten).
- Na **home** as ações burn/redeem usam o contexto (contrato fixo/mock). O fluxo **on-chain real** está em **`/burn/[campaign_id]`**.

### 1.4 Página `/burn/[campaign_id]`

- Carrega a campanha via **get_campaign(campaign_id)** no Factory.
- Lista de tokens queimáveis: TzKT (balances por endereço) ou **fallback RPC** quando TzKT devolve `[]` (ex.: Shadownet); filtrada por `burn_token_ids` da campanha para evitar `TOKEN_ID_NOT_ACCEPTED`.
- Créditos: **get_redeem_credits(campaign_id, userAddress)**.
- **Burn:** factory.burn({ campaign_id, token_id }); **Redeem:** factory.redeem(campaign_id).

### 1.5 TezosContext

- Expõe wallet, RPC, e (na home) `nftContractAddress`, `burnToken`, `redeemToken` para modo não-campanha. Em `/burn/[campaign_id]` as chamadas são feitas diretamente ao Factory via `src/lib/factory.ts`.

---

## 2. Fluxo adequado com o Factory Burn-to-Redeem

O contrato Factory que deployaste tem:

- **create_and_deposit(params)** — cria campanha e deposita recompensas; o novo id é o que estava em `next_campaign_id` no momento da tx (após a tx, passa a ser `next_campaign_id - 1`).
- **burn(params)** — `params = { campaign_id, token_id }`; o utilizador tem de ter aprovado o **factory** como operador do token a queimar.
- **redeem(campaign_id)** — resgata 1 crédito na campanha (sem token_id).
- **get_campaign(campaign_id)** — view que devolve todos os dados da campanha (burn_token_contract, burn_token_ids, reward_token_contract, reward_token_id, reward_amount, limites, etc.).
- **get_redeem_credits({ campaign_id, address })** — créditos pendentes de um endereço numa campanha.
- **get_platform_fee()** — taxa em mutez para usar no `create_and_deposit`.

O fluxo mais adequado é:

1. **Criar campanha**  
   Utilizador em `/create` preenche o formulário. A UI chama o **Factory** (não o artist):  
   - Lê `get_platform_fee()`, mostra a taxa e estimativa de rede.  
   - Garante que o criador aprovou o factory como operador do token de recompensa.  
   - Chama **create_and_deposit** com os params do form e `amount = get_platform_fee()`.  
   - Após confirmação, sabe o **campaign_id** (ex.: lendo `get_next_campaign_id()` antes da tx; o novo id é esse valor).  
   - Mostra link para ser copiado e compartilhado para **`/burn/[campaign_id]`**.

2. **Partilhar**  
   O link partilhado é sempre **`/burn/[campaign_id]`**. Quem abre vai direto para a campanha certa.

3. **Queimar / Resgatar**  
   Em **`/burn/[campaign_id]`**:  
   - A página chama **get_campaign(campaign_id)** no factory.  
   - Se a campanha não existir → 404.  
   - Com os dados da campanha, alimentas a **mesma** BurnRedeemInterface (ou um componente equivalente):  
     - Painel “queimar”: tokens do utilizador no `burn_token_contract` que estejam em `burn_token_ids` (ou todos se a lista for vazia).  
     - Painel “resgatar”: o reward token + “tens X créditos” (via **get_redeem_credits**).  
   - **Burn:** chamar **factory.burn({ campaign_id, token_id })** (e não um contrato único com `burn(tokenId)`).  
   - **Redeem:** chamar **factory.redeem(campaign_id)**.

Assim, a **fonte de verdade** é a chain (factory + campaign_id); a UI só reflete e chama o contrato certo.

---

## 3. O que ajustar na UI (sem mudar tudo)

### 3.1 Criar a rota `/burn/[campaign_id]`

- **Ficheiro:** `src/app/burn/[campaign_id]/page.tsx`.
- A página recebe `campaign_id` pelos params.
- Chama a view **get_campaign(campaign_id)** do factory (usando `NEXT_PUBLIC_FACTORY_ADDRESS` e RPC).
- Estados: loading, 404 (campanha inexistente), erro de RPC.
- Quando tens os dados da campanha, renderizas a interface de burn/redeem **alimentada por essa campanha** (ver abaixo).

### 3.2 Alimentar BurnRedeemInterface (ou equivalente) por campanha

- **Opção A — Props:** BurnRedeemInterface passa a aceitar uma prop opcional, por exemplo `campaignData` (resultado de get_campaign). Quando `campaignData` existe:
  - Lista de “tokens para queimar” = tokens do utilizador no `campaignData.burn_token_contract` cujo `token_id` está em `campaignData.burn_token_ids` (ou todos se vazia).
  - “Token de recompensa” = `campaignData.reward_token_contract` + `reward_token_id` (e podes buscar nome/imagem na Objkt).
  - Créditos = **get_redeem_credits({ campaign_id, address: userAddress })**.
  - Ações: em vez de `burnToken(tokenId)` / `redeemToken(tokenId)` do contexto, chamar **factory.burn({ campaign_id, token_id })** e **factory.redeem(campaign_id)**.
- **Opção B — Contexto por campanha:** crias um “campaign context” em `/burn/[campaign_id]` que fornece os dados da campanha + funções `burn(campaign_id, token_id)` e `redeem(campaign_id)` que chamam o factory. BurnRedeemInterface consome esse contexto quando está numa página de campanha.

A escolha entre A e B é de organização; o importante é que, em `/burn/[campaign_id]`, **todos os dados e chamadas** venham do factory + campaign_id.

### 3.3 Formulário Create → Factory

- Trocar o submit actual (create_instance + create_scheme) por:
  1. Ler **get_platform_fee()** do factory (e mostrar “Taxa: X tez”).
  2. Montar os params no formato do factory:  
     `burn_token_contract`, `burn_token_ids` (máx. 5), `burn_amount`, `reward_token_contract`, `reward_token_id`, `reward_amount`, **reward_deposit** (ex.: quantidade que queres depositar), `start_time`, `end_time`, `total_max`, `per_address_max`.
  3. Garantir que o criador aprovou o **factory** como operador do token de recompensa (FA2 update_operators).
  4. Chamar **factory.create_and_deposit(params)** com **amount = get_platform_fee()**.
  5. Após confirmação: obter o novo **campaign_id** (ex.: ler `get_next_campaign_id()` antes da tx; o id da campanha criada é esse valor; ou extrair dos eventos/origination da tx, se preferires).
  6. Redirecionar para **`/burn/[campaign_id]`** (e opcionalmente guardar no localStorage para “meus esquemas” no futuro).

- Podes manter o botão “Simular página Burn-to-Redeem” como está (localStorage + `/`), para testes sem tx; o importante é que o **Submit** principal use o factory.

### 3.4 Home (`/`)

- Decisão de produto:
  - **Opção 1:** A home continua a ser “simulação” (localStorage) + fallback para mocks/exemplos; links reais são sempre `/burn/[campaign_id]`.
  - **Opção 2:** A home mostra uma lista de campanhas (ex.: últimas N do factory) e cada uma leva a `/burn/[id]`.
  - **Opção 3:** A home redireciona para “criar” ou para uma landing; não há burn/redeem sem campaign_id.

Para o MVP, a **Opção 1** é a que exige menos mudanças: Create → factory → link `/burn/[id]`; quem partilha manda esse link; a home pode ficar como está (simulação + demo).

### 3.5 TezosContext

- Podes manter o contexto actual para wallet (conectar, endereço, etc.).
- As funções **burn** e **redeem** genéricas (`nftContractAddress` + `burn(tokenId)` / `redeem(tokenId)`) deixam de ser usadas nas páginas que forem “por campanha”. Em `/burn/[campaign_id]` usas apenas chamadas ao **factory** (burn/redeem com campaign_id). Assim evitas misturar o contrato antigo com o factory.

---

## 4. Ordem sugerida de implementação

1. **Rota e dados da campanha**  
   Criar `/burn/[campaign_id]`, chamar **get_campaign** e tratar loading/404. Ainda sem usar BurnRedeemInterface; só mostrar os dados (ex.: JSON ou um layout simples) para validar.

2. **Alimentar a interface por campanha**  
   Passar os dados da campanha para BurnRedeemInterface (ou novo componente) e implementar **factory.burn** e **factory.redeem** nessa página. Garantir que “queimar” e “resgatar” funcionam para um `campaign_id` real.

3. **Create → factory**  
   Alterar o submit do CreateSchemeForm para **create_and_deposit** + obter **campaign_id** + redirecionar para `/burn/[campaign_id]`. Incluir **get_platform_fee** e aprovação do factory como operador do token de recompensa.

4. **Ajustes finos**  
   Mostrar créditos (get_redeem_credits), limites (total_max, per_address_max), janela de tempo (start_time, end_time), e decidir o que fazer na home (simulação vs lista vs redirect).

---

## 5. Resumo

| Onde        | Hoje                         | Fluxo adequado |
|------------|------------------------------|----------------|
| **Create** | Submit noutro contrato; simulação no localStorage | Submit = **create_and_deposit** no factory; taxa via **get_platform_fee**; após tx → redirect para **/burn/[campaign_id]** |
| **Burn/Redeem** | Só em `/`; dados do localStorage ou mock; chamadas a um contrato único | Nova rota **/burn/[campaign_id]**; dados da campanha via **get_campaign**; **burn** e **redeem** chamam o **factory** com campaign_id |
| **Home**   | Simulação + mocks            | Manter como está (MVP) ou depois lista de campanhas / redirect |

Com isto, a UI fica alinhada ao contrato Factory que já tens deployado, e os ajustes são pontuais (nova rota, dados por campanha, submit do Create e chamadas burn/redeem no factory), sem precisar de refazer toda a interface do zero.
