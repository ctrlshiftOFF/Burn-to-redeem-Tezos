# Features

## Resumo

| Feature | Onde | Descrição |
|--------|------|-----------|
| **Burn-to-Redeem (Home)** | `/` | Interface principal: banner, 3 painéis; modo simulação (localStorage) ou mock |
| **Burn por campanha** | `/burn/[campaign_id]` | Página por campanha: dados do Factory, tokens queimáveis (TzKT ou RPC), factory.burn e factory.redeem |
| **Simulação** | `/` (com dados do Create) | Esquema guardado no localStorage; tokens reais (objkt), processo de queima mock; sem wallet obrigatória |
| **Criar campanha** | `/create` | Wizard: create_and_deposit no Factory (taxa get_platform_fee); mesmo contrato burn/reward; ou Simular (botão Simular página na UI). “Simular página Burn-to-Redeem” |
| **Wallet** | Contexto + UI | Beacon Wallet; usado na home, Create e /burn/[campaign_id] |
| **APIs** | `src/app/api/` | Contratos/tokens (objkt), tokens por endereço (objkt/TzKT; fallback RPC em Shadownet) |

## Página inicial (`/`)

- **Componente:** `BurnRedeemInterface`.
- **Estrutura:** Ver [Estrutura da Home](../estrutura/home.md).
- **Resumo:** Banner (imagem, nome, descrição do esquema); em modo simulação: badge, janela de tempo, Total max, Max per address. Três painéis: (1) Controlo — LCD com log, botão ON/OFF, botão QUEIMAR; (2) Burn — dropdown de tokens, preview da imagem; (3) Redeem — token de recompensa com imagem.
- **Dados:** Com simulação → `simulationScheme` (localStorage); sem simulação → `TezosProvider` (burnableTokens, redeemableTokens) ou NFTs de exemplo.

## Simulação (Create → Home)

1. Em `/create` o utilizador preenche o formulário (coleções de burn/reward, tokens, datas, limites, metadata, imagem).
2. Clica em **“Simular página Burn-to-Redeem”**.
3. O app monta um `SimulationScheme` (tokens com imagens reais do objkt, metadata, datas, total max, per address max) e grava em `localStorage`, depois redireciona para `/`.
4. Na home, `BurnRedeemInterface` lê o esquema e mostra os tokens reais no dropdown (burn) e no painel Redeem; o botão QUEIMAR executa apenas um fluxo mock (mensagens no LCD, sem chamada ao contrato). Wallet opcional.

## Página Create (`/create`)

- **Componente:** `CreateSchemeForm` (formulário completo com estado local).
- Permite configurar um “scheme” e enviar para contrato (Create Scheme) ou **simular** (gravar esquema e ir para a home).

### Coleções e tokens (objkt.com)

- **Burn:** Mostra coleções que o utilizador **criou** (contrato) ou onde é **co-criador** (token_creator). Em coleções colaborativas, só aparecem os **tokens que o utilizador co-criou** (filtro por `creator_address` no token).
- **Reward:** Só coleções onde o utilizador **tem tokens** (held); só tokens que possui (para poder transferir como recompensa).
- Coleção “Open Objkt” é ocultada. Tokens 100% queimados (burn address) não aparecem.

### Campos do esquema

| Campo | Significado |
|-------|-------------|
| **Amount per burn** | Em “Allow all”: quantidade de tokens a queimar por resgate. Em “Specific token”: quantidade **por token** (input em cada card de token selecionado). |
| **Amount per reward** | Quantidade de NFTs de recompensa que o utilizador recebe **por cada resgate**. Ex.: 1 = um NFT por queima. |
| **Total max** | Número máximo **total** de resgates no esquema (0 = ilimitado). Ex.: 100 = apenas 100 resgates no total. |
| **Max per address** | Número máximo de resgates **por carteira** (0 = ilimitado). Ex.: 1 = cada carteira pode resgatar apenas uma vez. |
| **Metadata** | Nome, descrição e imagem do esquema — aparecem no banner da página burn-to-redeem. |

### Botões

- **Simular página Burn-to-Redeem** — Valida dados, grava esquema (com imagens reais dos tokens) no localStorage e navega para `/`.
- **Create Scheme** — Submete para contrato (requer wallet e factory/artist instance; lógica on-chain ainda em integração).

## Wallet e contexto

- `TezosProvider`: Tezos Toolkit, Beacon Wallet, connect/disconnect, userAddress, burnableTokens, redeemableTokens, burnToken, error.
- Usado na home (quando não em simulação) e na página `/create` (conexão e listas de coleções/tokens).

## Fluxo on-chain (implementado)

- **Create** → Factory **create_and_deposit** → link `/burn/[campaign_id]`.
- **Burn/Redeem** em `/burn/[campaign_id]`: **factory.burn(campaign_id, token_id)** e **factory.redeem(campaign_id)**. Tokens queimáveis via TzKT ou fallback RPC (ex.: Shadownet).
- **Displays LCD** na home continuam mock em modo simulação; em `/burn/[campaign_id]` podem ser alimentados com dados reais (get_redeem_credits, op hash). Ver [Estrutura da Home — Dados nos displays LCD](../estrutura/home.md#dados-nos-displays-lcd-mock-vs-reais).

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
