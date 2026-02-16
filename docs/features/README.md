# Features

## Resumo

| Feature | Onde | Descrição |
|--------|------|-----------|
| **Burn-to-Redeem (Home)** | `/` | Interface principal: banner do esquema, 3 painéis (Controlo LCD, Burn, Redeem), seleção de token para queimar, processo mock ou real |
| **Simulação** | `/` (com dados do Create) | Esquema guardado no localStorage; tokens reais (objkt), processo de queima mock; sem wallet obrigatória |
| **Criar esquema** | `/create` | Formulário para configurar esquemas burn-to-redeem; coleções/tokens via objkt; botão “Simular página Burn-to-Redeem” |
| **Wallet** | Contexto + UI | Beacon Wallet, endereço, listas de tokens (burnable/redeemable); usado na home e no Create |
| **APIs** | `src/app/api/` | Contratos/tokens (objkt), redeem (Taquito), tokens por endereço |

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

## Próximos passos (a documentar / implementar)

- Fluxo on-chain completo: como os esquemas criados em `/create` são persistidos no contrato e como a home carrega um esquema real (por ID ou endereço).
- Integração do botão QUEIMAR na home com o contrato (queima real + redeem).
- **Displays LCD com dados reais:** Os terminais/monitores podem mostrar informações reais (hashes de tx, confirmação, reward balance, créditos de redeem, erros do contrato) em vez de mock; ver [Estrutura da Home — Dados nos displays LCD](../estrutura/home.md#dados-nos-displays-lcd-mock-vs-reais).

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-16*
