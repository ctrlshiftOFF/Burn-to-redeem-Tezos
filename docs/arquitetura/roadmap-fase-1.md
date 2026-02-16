# Roadmap Fase 1: MVP On-Chain

Este documento detalha as tarefas da **Fase 1** do [Roadmap de implementação](./roadmap-implementacao.md): objetivo, ordem de execução, entregáveis e critérios de conclusão. É aqui que estamos atualmente.

**Objetivo da Fase 1:** Provar que o core funciona sem BD — factory na testnet, criar campanha via UI, partilhar link `/burn/[campaign_id]`, e utilizadores conseguem queimar e resgatar.

---

## Estado atual do projeto (referência)

- **Factory:** Contrato implementado (SmartPy), testado e **deployado na Shadownet** (2026-02-16). Endereço: `KT1KYodrFkdKwqTXVdGPGrBSTFCU7hm3AKVj`. Explorer: https://shadownet.tzkt.io/KT1KYodrFkdKwqTXVdGPGrBSTFCU7hm3AKVj
- **App:** Configurável via `NEXT_PUBLIC_FACTORY_ADDRESS` e `NEXT_PUBLIC_TEZOS_RPC_URL` (ver [Setup](../setup/README.md)).
- **Home** (`/`): `BurnRedeemInterface` — usa um único `nftContractAddress` do contexto (um contrato fixo); ainda não alimentado por factory + campaign_id.
- **Create** (`/create`): formulário para configurar esquema; grava em localStorage (simulação); **não** chama ainda `create_campaign` no factory.
- **Rotas:** Não existe ainda `/burn/[campaign_id]`.
- **Contexto:** `TezosProvider` com `rpcUrl` e `nftContractAddress`; sem noção de “factory” nem “campaign_id” no fluxo da UI.

---

## Visão geral das tarefas (ordem sugerida)

| # | Bloco | Tarefas | Entregável |
|---|--------|---------|------------|
| 1 | **Contrato** | Especificar storage e entrypoints do factory; implementar e testar | Factory contract (SmartPy/LIGO) pronto a deploy |
| 2 | **Deploy** | Deploy do factory na testnet; configurar app para usar factory + testnet | Factory deployado; endereço em env |
| 3 | **Routing** | Rota dinâmica `/burn/[campaign_id]`; página lê campanha do factory | Abrir `/burn/1` carrega dados da campanha 1 da chain |
| 4 | **UI Burn/Redeem** | BurnRedeemInterface alimentado por factory + campaign_id (em vez de contrato fixo) | Queimar/resgatar numa campanha específica funciona |
| 5 | **UI Criar campanha** | Form “criar campanha” chama factory e mostra link com campaign_id | Criar campanha → ver link → partilhar |

---

## 1. Contrato: Factory

**Objetivo:** Ter um contrato que guarda N campanhas e expõe `create_campaign` e (no mínimo) a lógica ou ponte para burn/redeem por `campaign_id`.

### 1.1 Especificação do factory

- **Storage (mínimo sugerido):**
  - `campaigns`: mapa `campaign_id → dados da campanha` (ex.: contrato de burn, contrato/token de reward, limites, admin/criador).
  - `next_campaign_id`: nat (incrementado em cada criação).
  - Opcional para Fase 1: `platform_fee`, `platform_wallet` (para monetização depois).

- **Entrypoints (mínimo para MVP):**
  - `create_campaign(params)`: valida parâmetros, grava nova campanha com `next_campaign_id`, incrementa id, devolve ou emite evento com o novo `campaign_id`.
  - Burn/redeem: ou o factory chama contratos externos (ex.: FA2 burn + transfer de reward), ou há entrypoints `burn(campaign_id, ...)` / `redeem(campaign_id, ...)` que leem a campanha e executam a lógica.

- **Views / getters (para a app ler sem tx):**
  - `get_campaign(campaign_id)`: devolve os dados da campanha (o que a UI precisa para mostrar opções e chamar burn/redeem).

### 1.2 Implementação e testes

- Implementar o contrato (SmartPy, LIGO ou outra linguagem que compiles para Michelson).
- Testes unitários: criar campanha, ler campanha, executar burn/redeem para uma campanha.
- Documentar: storage, entrypoints, views e formato dos parâmetros (ex.: em comentários no repo ou em `docs/`).

**Critério de conclusão:** Contrato compila, testes passam, documentação mínima disponível; decisão tomada sobre testnet (recomendado: Shadownet).

---

## 2. Deploy do factory na testnet

**Objetivo:** Factory deployado numa testnet Tezos (recomendado: Shadownet); app configurável para usar esse endereço e RPC da testnet.

### 2.1 Deploy

- Configurar rede (RPC, faucet se necessário).
- Fazer deploy do factory com storage inicial (ex.: `next_campaign_id = 0`, mapa de campanhas vazio, opcionalmente `platform_wallet` e `platform_fee`).
- Guardar o **endereço do factory** (KT1...).

### 2.2 Configuração da app

- Variável de ambiente (ex.: `NEXT_PUBLIC_FACTORY_ADDRESS`) com o endereço do factory.
- Variável para RPC da testnet (ex.: `NEXT_PUBLIC_TEZOS_RPC_URL`) usada pelo `TezosToolkit` / Beacon (Beacon deve estar configurado para a mesma rede).
- No código, usar o factory address a partir de env em vez de (ou além de) um contrato NFT fixo.

**Critério de conclusão:** Factory deployado; app conecta à testnet e consegue ler do factory (ex.: chamar view `get_campaign` ou ler storage).

---

## 3. Routing: `/burn/[campaign_id]`

**Objetivo:** Rota dinâmica que recebe `campaign_id` e mostra uma página de burn/redeem para essa campanha.

### 3.1 Criar rota e página

- Criar em `src/app/burn/[campaign_id]/page.tsx` (App Router).
- A página recebe `campaign_id` (string) pelos params; pode validar (ex.: número natural).
- Renderizar a mesma interface de burn/redeem que já existe, mas **alimentada pelos dados da campanha** (obtidos do factory na chain).

### 3.2 Carregar dados da campanha na chain

- Na página (ou num hook): usar Taquito para chamar a view/getter do factory `get_campaign(campaign_id)` (ou ler o storage do factory e extrair a campanha).
- Tratar estados: loading, campanha não encontrada (404), erro de RPC.
- Passar os dados da campanha (endereços de contratos, token ids, limites, etc.) para o componente de burn/redeem.

**Critério de conclusão:** Abrir `/burn/1` (ou outro id existente) carrega os dados da campanha 1 a partir do factory e mostra a UI; id inexistente ou inválido mostra erro/404.

---

## 4. UI Burn/Redeem por campanha

**Objetivo:** O componente de burn/redeem (ex.: `BurnRedeemInterface`) passar a funcionar com “factory + campaign_id” em vez de um único `nftContractAddress` fixo.

### 4.1 Alimentar a UI com dados da campanha

- A página `/burn/[campaign_id]` obtém os dados da campanha (contrato(s) de burn, reward, limites).
- Passar esses dados ao `BurnRedeemInterface` (ou ao contexto) como “contrato/campanha ativa”: ex. `factoryAddress`, `campaignId`, e parâmetros necessários para listar tokens queimáveis, listar rewards e chamar burn/redeem.

### 4.2 Chamadas ao factory (ou aos contratos indicados pela campanha)

- **Listar tokens queimáveis:** Consoante o desenho do factory/campanha — pode ser um contrato FA2 + token_ids na campanha; a app chama esse contrato ou uma view do factory.
- **Burn:** Chamar a entrypoint correta (no factory, ex. `burn(campaign_id, token_id)`, ou no contrato indicado pela campanha), com a wallet do utilizador a assinar.
- **Redeem:** Idem — entrypoint no factory ou no contrato de reward; utilizador assina.

Ajustar `TezosContext` (ou um contexto específico de “campanha ativa”) para aceitar factory + campaign_id e usar os endereços/parâmetros da campanha em vez de um único `nftContractAddress`.

**Critério de conclusão:** Na página `/burn/[campaign_id]`, um utilizador com wallet conectada consegue ver tokens queimáveis, escolher um, queimar e resgatar; as transações são bem-sucedidas na testnet.

---

## 5. UI Criar campanha

**Objetivo:** No Create, o utilizador preenche os parâmetros da campanha e submete; a app chama o factory `create_campaign`; após confirmação, mostra o link partilhável `/burn/[campaign_id]`.

### 5.1 Formulário “Criar campanha”

- Reutilizar ou adaptar o formulário existente em `/create` para os campos necessários ao `create_campaign` do factory (ex.: contrato/tokens queimáveis, token de reward, limites, datas se aplicável).
- Botão de submissão: “Criar campanha” (ou “Create campaign”).

### 5.2 Chamada ao factory e feedback

- Ao submeter: construir os parâmetros no formato esperado pelo contrato; chamar a entrypoint `create_campaign` do factory (utilizador assina com a wallet).
- Após confirmação da tx: obter o novo `campaign_id` (do evento/return value ou do storage: ex. `next_campaign_id - 1`).
- Mostrar mensagem de sucesso e o **link partilhável:** `https://<teu-dominio>/burn/<campaign_id>` (e botão “Copiar link” se quiseres).

### 5.3 Navegação

- Opcional: após criar, botão “Abrir página da campanha” que navega para `/burn/[campaign_id]`.

**Critério de conclusão:** Utilizador cria campanha a partir do form; recebe o link com `campaign_id`; ao abrir esse link, a página de burn/redeem carrega e a campanha está operacional (pode testar queimar/resgatar).

---

## Resumo de entregáveis da Fase 1

| Entregável | Descrição |
|------------|-----------|
| **Factory contract** | Contrato com `create_campaign`, get_campaign (view/storage), e burn/redeem por campaign_id; testado. |
| **Factory deployado** | Endereço na testnet; app configurada com env (factory address + RPC). |
| **Rota `/burn/[campaign_id]`** | Página que lê campanha do factory e mostra UI de burn/redeem. |
| **Burn/redeem por campanha** | Listagem, burn e redeem funcionam para uma campanha escolhida pela URL. |
| **Criar campanha no Create** | Form chama factory; utilizador vê link `/burn/[campaign_id]` após sucesso. |

---

## Checklist de conclusão da Fase 1

- [x] Factory implementado e testado (storage, create_campaign, get_campaign, burn/redeem).
- [x] Factory deployado na testnet; endereço em `NEXT_PUBLIC_FACTORY_ADDRESS` (ou equivalente).
- [x] App configurada para usar RPC da testnet e endereço do factory (variáveis de ambiente documentadas).
- [ ] Rota `src/app/burn/[campaign_id]/page.tsx` existe e carrega dados da campanha do factory.
- [ ] Na página `/burn/[campaign_id]`, queimar e resgatar funcionam para essa campanha.
- [ ] Em `/create`, “Criar campanha” chama o factory e, após sucesso, mostra o link `/burn/[campaign_id]`.
- [ ] Fluxo completo verificado: criar campanha → copiar link → abrir noutra sessão/anon → queimar e resgatar.

Quando todos os itens estiverem concluídos, a Fase 1 está fechada e pode avançar para a Fase 2 (UX layer com Supabase e slugs).

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-16*
