# Deploy na Shadownet — Guia de estudo

Este documento consolida o que é necessário para **executar o deploy** do contrato Burn-to-Redeem Factory na **Shadownet**, a testnet recomendada pelo Tezos.

---

## 1. O que é a Shadownet

- **Shadownet** é a **testnet principal** do Tezos: ambiente de pré-produção, o mais próximo possível da Mainnet.
- Permite obter **tez de teste** via faucet (sem custo).
- **Nota:** Por ser mais recente, algumas wallets e ferramentas podem ainda não suportar Shadownet; para desenvolvimento de contratos com octez-client e RPC público, o fluxo é o mesmo.

Referência: [Tezos – Testing on testnets](https://docs.tezos.com/developing/testnets) e [Teztnets](https://teztnets.com/).

---

## 2. Recursos da Shadownet (referência rápida)

| Recurso | URL / valor |
|--------|-------------|
| **RPC (público)** | `https://rpc.shadownet.teztnets.com` |
| **Faucet** | https://faucet.shadownet.teztnets.com/ |
| **Explorer (TzKT)** | https://shadownet.tzkt.io/ |
| **Rolling Snapshot** | https://snapshots.tzinit.org/shadownet/rolling |
| **Nome da rede** | `TEZOS_SHADOWNET_2025-08-07T20:00:00Z` |
| **Build Octez (referência)** | `tezos/tezos:octez-v24.1-1` (ver [teztnets.com/shadownet-about](https://teztnets.com/shadownet-about)) |

---

## 3. Pré-requisitos para deploy

1. **Python 3.10+** e **SmartPy para Tezos** — para compilar o contrato (ver secção 5). Em **Windows** o SmartPy não é suportado; usar **WSL (Ubuntu)** e `smartpy-tezos` (não `smartpy` do PyPI). Ver `.cursor/rules/contracts-wsl.mdc`.
2. **Node.js** e dependências do projeto (`npm install`) — para o script de deploy recomendado (Taquito + RPC forging).
3. **Chave e tez na Shadownet:**
   - Obter tez no [Faucet Shadownet](https://faucet.shadownet.teztnets.com/) (inserir o endereço da wallet).
   - A chave secreta (edsk...) é usada no ficheiro `.env` pelo script Node; ver secção 7.

**Alternativa:** Se preferires usar **octez-client** em vez do script Node, precisas da suite Octez (ver [Tezos – How to get](https://tezos.gitlab.io/introduction/howtoget.html)) ou Docker; ver secções 8–9.

---

## 4. Fluxo de deploy (resumo)

**Método recomendado (Node.js):**

1. **Compilar** o contrato (SmartPy) → gera `contracts/output/factory_deploy/step_001_cont_0_contract.json` e `step_001_cont_0_storage.json`.
2. **Obter tez** na Shadownet via [faucet](https://faucet.shadownet.teztnets.com/).
3. Criar **`.env`** na raiz do repo a partir de `.env.example` e preencher `DEPLOYER_PRIVATE_KEY=edsk...`.
4. Na raiz do projeto: **`npm run deploy:factory`**. O script usa RPC forging (compatível com o protocolo 024 da Shadownet) e imprime o endereço KT1... após confirmação.

**Alternativa (octez-client):** Compilar → obter tez → importar chave no octez-client → originar com os ficheiros `.tz` (secções 8–9).

---

## 5. Compilar o contrato

No diretório do repositório:

```bash
cd contracts
```

Definir o diretório de saída (opcional; por defeito o SmartPy pode usar outro):

```bash
# Linux/macOS
export SMARTPY_OUTPUT_DIR=./output
python deploy/deploy_factory.py

# Windows (PowerShell)
$env:SMARTPY_OUTPUT_DIR = ".\output"
python deploy/deploy_factory.py
```

Saída esperada:

- `contracts/output/factory_deploy/step_001_cont_0_contract.tz` e `step_001_cont_0_contract.json` — código do contrato.
- `contracts/output/factory_deploy/step_001_cont_0_storage.tz` e `step_001_cont_0_storage.json` — storage inicial.

O script de deploy Node (secção 10) usa os ficheiros **JSON**; o octez-client (secções 8–9) usa os `.tz`.

O script `deploy/deploy_factory.py` usa o módulo `src.factory` e a configuração em `deploy/config.py` (platform_wallet, platform_fee, community_wallet).

---

## 6. Obter tez na Shadownet

1. Abrir https://faucet.shadownet.teztnets.com/
2. Inserir o **endereço tz1...** (ou tz2/tz3) da conta que vai assinar o deploy.
3. Solicitar tez; aguardar a transação ser incluída na rede.

---

## 7. Onde obter a chave secreta (para o script de deploy)

A **chave secreta** é a da **mesma conta** cujo endereço usaste no faucet (a que tem os tez). O formato esperado é **não encriptado**, por exemplo `edsk...` (ed25519) ou outro prefixo conforme o tipo de conta.

**Depende da carteira que usas:**

| Carteira | Como obter a chave |
|----------|---------------------|
| **Temple Wallet** (browser) | Definições da conta → **Export private key** / **Reveal secret key**. Copia a chave (edsk...). |
| **Kukai** | Entrar na conta → **Settings** → **Export private key** (revela a chave secreta). |
| **Umami** | Definições da conta → opção para exportar/revelar a chave privada. |
| **Outras (Beacon)** | O Beacon só conecta a uma carteira; a chave está **na própria carteira** (Temple, Kukai, etc.). Abre essa extensão/app e exporta a chave de lá. |

**Segurança:**

- A chave secreta controla todos os fundos dessa conta. **Nunca a partilhes, não a coles em chats nem a guardes em repositórios.**
- Para deploy em testnet podes usar uma conta **só para testes** (criar nova conta na Temple/Kukai, pedir tez no faucet e usar essa chave só no script).

**Formato:** O script espera a chave **unencrypted** (ex.: `edsk2...` ou `edsk3...`). Se a carteira exportar em formato encriptado com passphrase, precisas de a desencriptar primeiro (por exemplo com `octez-client import secret key` e depois exportar, ou usar uma opção “Reveal”/“Export unencrypted” se a carteira tiver).

---

## 8. Configurar o octez-client para Shadownet

Usar sempre o **endpoint** da Shadownet para não misturar com Mainnet ou outras redes.

**Importar chave secreta** (substituir `mykey` e `<your_key>`):

```bash
octez-client --endpoint https://rpc.shadownet.teztnets.com import secret key mykey unencrypted:<your_key>
```

Ou, se a chave estiver em ficheiro:

```bash
octez-client --endpoint https://rpc.shadownet.teztnets.com import secret key mykey file:path/to/key.json
```

**Verificar saldo:**

```bash
octez-client --endpoint https://rpc.shadownet.teztnets.com get balance for mykey
```

---

## 9. Originar o contrato

A partir do diretório `contracts/` (onde está a pasta `output/`):

**Linux/macOS (bash):**

```bash
octez-client --endpoint https://rpc.shadownet.teztnets.com \
  originate contract BurnToRedeemFactory \
  transferring 0 from mykey \
  running output/factory_deploy/step_001_cont_0_contract.tz \
  --init "$(cat output/factory_deploy/step_001_cont_0_storage.tz)" \
  --burn-cap 5
```

**Windows (PowerShell):** o `$(cat ...)` não existe; é preciso passar o conteúdo do storage de outra forma. Exemplo lendo o ficheiro:

```powershell
$storage = Get-Content -Path "output\factory_deploy\step_001_cont_0_storage.tz" -Raw
octez-client --endpoint https://rpc.shadownet.teztnets.com `
  originate contract BurnToRedeemFactory `
  transferring 0 from mykey `
  running output/factory_deploy/step_001_cont_0_contract.tz `
  --init $storage `
  --burn-cap 5
```

- **Burn-cap:** 5 é um valor típico para um contrato deste tamanho; o cliente pode sugerir um valor se for insuficiente.
- **Resultado:** no output do comando aparece o endereço **KT1...** do contrato originado. Guardar esse endereço.

---

## 10. Deploy com Node.js (Taquito) — método recomendado

O script `scripts/deploy-factory.js` usa **Taquito** e **RPC forging**: o nó da Shadownet forja a operação (serialização compatível com o protocolo 024), o script apenas assina e injeta. Assim evita-se o erro `invalid_signature` que pode ocorrer com o forger local do Taquito em redes mais recentes.

**Passos:**

1. **Compilar** o contrato (secção 5). É necessário ter os ficheiros JSON em `contracts/output/factory_deploy/`:
   - `step_001_cont_0_contract.json`
   - `step_001_cont_0_storage.json`

2. **Obter tez** na Shadownet (faucet, secção 6).

3. **Configurar `.env`** na raiz do repositório:
   ```bash
   # Linux/macOS
   cp .env.example .env
   # Windows (PowerShell)
   Copy-Item .env.example .env
   ```
   Editar `.env` e preencher:
   - `TEZOS_RPC_URL=https://rpc.shadownet.teztnets.com` (já no exemplo)
   - `DEPLOYER_PRIVATE_KEY=edsk...` (chave secreta da conta com tez; ver secção 7)

4. **Executar o deploy** (na raiz do projeto):
   ```bash
   npm run deploy:factory
   ```
   O script carrega as variáveis de `.env`, forja a operação via RPC, assina e injeta. No fim imprime o **endereço do contrato** (KT1...) e as variáveis para a app (`NEXT_PUBLIC_FACTORY_ADDRESS`, `NEXT_PUBLIC_TEZOS_RPC_URL`).

---

## 11. Após o deploy (guardar endereço e configurar app)

- **Guardar o endereço do factory (KT1...)** — usar na app como `NEXT_PUBLIC_FACTORY_ADDRESS`.
- **Configurar a app** para a Shadownet:
  - `NEXT_PUBLIC_FACTORY_ADDRESS=<endereço KT1 do factory>`
  - `NEXT_PUBLIC_TEZOS_RPC_URL=https://rpc.shadownet.teztnets.com`
  - Beacon (ou outra wallet) deve estar configurada para a rede **Shadownet** (verificar suporte da wallet).
- **Explorador Shadownet:** https://shadownet.tzkt.io/ — pesquisar pelo endereço KT1... para ver o contrato, storage e operações.

**Exemplo (deploy de referência):** Factory em Shadownet: `KT1WcjAZmLhNqFp68QHApH71uTXir1XHXRCL`. Explorer: https://shadownet.tzkt.io/KT1WcjAZmLhNqFp68QHApH71uTXir1XHXRCL. A taxa de plataforma pode ser definida com o script `scripts/set-platform-fee.js` (ex.: 5 tez = 5000000 mutez).

---

## 12. Testar o contrato (e2e na Shadownet)

Para validar o factory depois do deploy (criar campanha → queimar → resgatar):

1. **Compilar o token FA2 de teste** (em **WSL**, onde o SmartPy corre):
   ```bash
   cd contracts && SMARTPY_OUTPUT_DIR=./output python3 deploy/deploy_fa2.py
   ```
   Gera `contracts/output/fa2_deploy/step_001_cont_0_contract.json` e `step_001_cont_0_storage.json`.

2. **Configurar `.env`** com o endereço do factory (`NEXT_PUBLIC_FACTORY_ADDRESS=KT1...`) e a mesma chave que tem tez (`DEPLOYER_PRIVATE_KEY`).

3. **Executar o teste e2e** (na raiz do projeto):
   ```bash
   npm run test:factory
   ```
   O script usa **create_and_deposit** (criação atómica com depósito de reward). Se o script ainda referir `create_campaign` + `deposit_reward`, deve ser atualizado para o entrypoint único `create_and_deposit`. Em caso de `invalid_signature` ou `gas_limit_too_high`, ver secção 10 (Taquito / protocolo 024).

Guia detalhado: [Testar o factory na Shadownet](test-factory-shadownet.md).

---

## 13. Referências no repositório

- **Compilação e deploy:** `contracts/README.md` (Compiling for Deployment, Deploy via Node, Deploying to Testnet).
- **Script de deploy Node:** `scripts/deploy-factory.js`.
- **Script de teste e2e:** `scripts/test-factory-shadownet.js`.
- **Scripts de compilação:** `contracts/deploy/deploy_factory.py` (factory), `contracts/deploy/deploy_fa2.py` (token de teste).
- **Especificação do contrato:** `docs/arquitetura/contrato-factory.md`.
- **Roadmap Fase 1:** `docs/arquitetura/roadmap-fase-1.md`.
- **Referências externas (testnets):** `docs/referencias.md`.

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
