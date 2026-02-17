# Estrutura da página inicial (Home)

A página inicial (`/`) é a interface **Burn-to-Redeem**: o utilizador liga o “sistema”, escolhe um token para queimar e dispara o processo (queima → recompensa). O componente principal é `BurnRedeemInterface` (`src/components/burn-redeem-interface.tsx`).

## Layout geral

- **Raiz:** `src/app/page.tsx` — `<main>` com fundo preto e `<Suspense>` em volta de `<BurnRedeemInterface />`. Sem navbar; cabeçalho simplificado.
- **Background:** Imagem de fundo (`/toxic-img.jpg`) com overlay escuro; conteúdo em `z-20` com `max-w-7xl`, centralizado.

## Blocos da interface (de cima para baixo)

### 1. Barra de simulação (quando há esquema de simulação)

- **Condição:** `simulationScheme` existe (localStorage, vindo do formulário `/create` → “Simular página Burn-to-Redeem”).
- **Conteúdo:** Badge “Modo simulação — dados dos tokens reais, processo mock” e link “Sair da simulação” (limpa esquema e navega para `/create`).

### 2. Banner do esquema

- **Imagem:** URL do esquema (metadata do create) ou placeholder (placekitten). Se for `data:` (preview de ficheiro), usa `<img>`; caso contrário `<Image>` Next.js.
- **Texto:** Nome do esquema e descrição (quando existem).

### 3. Info do esquema (apenas em simulação)

- Janela de tempo (start / end).
- **Total max:** Número máximo de resgates no total (0 = ilimitado).
- **Max per address:** Número máximo de resgates por carteira (0 = ilimitado).

### 4. Área principal: três painéis em linha

Layout `flex flex-row`, três colunas de largura igual (`w-1/3`), altura fixa `h-[450px]`, com `gap-8`.

#### Painel esquerdo — Controlo (LCD + botões)

- **Display LCD** (estilo terminal verde):
  - Cabeçalho “LCD_TERMINAL” e indicador de estado.
  - Área de log com mensagens em tempo real (boot, conexão wallet, seleção de token, processo de queima).
  - Efeitos: scanline, glitch, typewriter.
- **Botões:**
  - **ON/OFF (verde):** Liga/desliga o “sistema”; ao ligar inicia boot e pode solicitar conexão da wallet (Beacon).
  - **QUEIMAR (vermelho):** Inicia o processo de queima do token selecionado. Em modo simulação não chama contrato (mock); sem simulação chama `burnToken` do contexto.

#### Painel central — Burn (seleção do token a queimar)

- **Display LCD** “BURN_SELECTION”:
  - **Dropdown:** Lista de tokens disponíveis para queimar. Em modo simulação = `simulationScheme.burnTokens` (imagens reais do objkt); sem simulação = `burnableTokens` do contexto ou NFTs de exemplo (placekitten).
  - **Área de preview:** Quando um token está selecionado, mostra a imagem do token (200×200px) com overlay verde e efeitos de glitch durante o processo.
- Dependência de wallet: em simulação o dropdown é ativo sem wallet; sem simulação exige `isConnected`.

#### Painel direito — Redeem (token de recompensa)

- **Display LCD** “REDEEM_TOKEN”:
  - Estado “STATUS: PRONTO PARA RECEBER” ou “AGUARDANDO CONEXÃO” (em simulação trata como pronto).
  - Conteúdo:
    - Sem token de burn selecionado: “SELECIONE UM TOKEN NO PAINEL DE BURN”.
    - Com token selecionado e token de recompensa disponível: imagem do **reward token** (em simulação = `simulationScheme.rewardToken`; senão = `redeemableTokens` do contexto).
- Imagem do reward em container 200×200px, com overlay e efeitos de glitch.

## Fluxo de dados

| Modo        | Tokens para queimar     | Token de recompensa   | Wallet obrigatória | Processo “Queimar”   |
|------------|-------------------------|------------------------|--------------------|----------------------|
| Simulação  | `simulationScheme.burnTokens` | `simulationScheme.rewardToken` | Não                | Mock (mensagens only) |
| Normal (home) | `burnableTokens` (contexto) ou exampleNFTs | `redeemableTokens` (contexto) | Sim | `burnToken(id)` (contexto) |
| **Por campanha** (`/burn/[campaign_id]`) | Tokens do Factory (burn_token_ids); TzKT ou RPC | get_campaign + get_redeem_credits | Sim | **factory.burn** e **factory.redeem** |

## Dados nos displays LCD (mock vs. reais)

Os monitores/terminais (LCD verde nos três painéis) mostram atualmente **mensagens mockadas** no fluxo de queima e resgate (ex.: "SIMULAÇÃO: TRANSAÇÃO MOCK", "RESGATE CONCLUÍDO (MOCK)", tempos de confirmação fixos com `setTimeout`). **As mesmas interfaces podem exibir informações reais do processo** quando o factory e a campanha estiverem integrados.

### O que pode ser real (após integração com o factory)

| Origem | Dados que podem aparecer nos displays |
|--------|--------------------------------------|
| **Views do factory** | Nome da campanha, `reward_balance` (rewards disponíveis), `total_max` / `per_address_max`. Ex.: "CAMPAIGN: [nome]", "REWARDS LEFT: 42", "MAX PER WALLET: 1". |
| **Fluxo de burn** | "ENVIANDO TOKEN PARA O FACTORY…" → "TX: [opHash]" (hash real do Taquito). Confirmação real via `operation.confirmation()` em vez de `setTimeout`; depois "CONFIRMED IN BLOCK" (e opcionalmente link do explorer). "CRÉDITO DE REDEEM REGISTADO" quando o factory tiver processado o transfer. |
| **Fluxo de redeem** | "REDEEM CREDITS: X" (dado por `get_redeem_credits(campaign_id, address)`). "ENVIANDO REDEEM…" → "TX: [opHash]" → "REWARD ENTREGUE" após confirmação real. |
| **Erros** | Mensagens reais do contrato ou do Taquito (ex.: "REWARD_BALANCE_INSUFFICIENT", "CAMPAIGN_NOT_ACTIVE", "USER_CANCELLED") em vez de apenas "ERRO: FALHA NO PROCESSO". |

O **aspecto visual** (LCD, scanlines, glitch, efeito de digitação) mantém-se; apenas o **conteúdo** de cada linha passa a vir da chain (views, hashes, estado de confirmação) e do Taquito (op hash, eventos de confirmação). Referência do contrato: [Contrato Factory — Especificação](../arquitetura/contrato-factory.md).

## Ficheiros envolvidos

- **Página:** `src/app/page.tsx` — renderiza `BurnRedeemInterface` em Suspense.
- **Componente:** `src/components/burn-redeem-interface.tsx` — toda a UI (banner, 3 painéis, animações, TypewriterText, lógica de simulação).
- **Simulação:** `src/lib/simulation-scheme.ts` — tipo `SimulationScheme`, `getSimulationScheme()`, `saveSimulationScheme()`, `clearSimulationScheme()` (localStorage).
- **Contexto:** `src/context/tezos-context.tsx` — `useTezos()`, `burnableTokens`, `redeemableTokens`, `burnToken`, `connectWallet`, etc.

## Dependências de UI

- **next/image** para imagens (banner e tokens); data URLs usam `<img>`.
- **framer-motion** para animação dos botões (power, queimar).
- **next/link** para “Sair da simulação”.
- CSS-in-JS (tag `<style>`) para keyframes de glitch, scanline, typewriter, etc.

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
