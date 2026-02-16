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
| **Rolling Snapshot** | https://snapshots.tzinit.org/shadownet/rolling |
| **Nome da rede** | `TEZOS_SHADOWNET_2025-08-07T20:00:00Z` |
| **Build Octez (referência)** | `tezos/tezos:octez-v24.1-1` (ver [teztnets.com/shadownet-about](https://teztnets.com/shadownet-about)) |

---

## 3. Pré-requisitos para deploy

1. **Python 3.10+** e **SmartPy** — para compilar o contrato:
   ```bash
   pip install smartpy-tezos
   ```

2. **octez-client** — para originar o contrato na rede:
   - Instalar a suite Octez (ver [Tezos – How to get](https://tezos.gitlab.io/introduction/howtoget.html)) ou usar o Docker oficial:
     ```bash
     docker run -it --entrypoint=/bin/sh tezos/tezos:octez-v24.1-1
     ```
   - Para deploy **sem** correr um nó local, basta usar o **octez-client** apontando para o RPC público da Shadownet.

3. **Chave e tez na Shadownet:**
   - Obter tez no [Faucet Shadownet](https://faucet.shadownet.teztnets.com/) (inserir o endereço da wallet).
   - A chave pode ser importada no `octez-client` (ver passo 4 abaixo).

---

## 4. Fluxo de deploy (resumo)

1. **Compilar** o contrato (SmartPy) → gera ficheiros `.tz` (Michelson) em `contracts/output/factory_deploy/`.
2. **Obter tez** na Shadownet via faucet.
3. **Importar a chave** no octez-client com endpoint Shadownet.
4. **Originar** o contrato com `octez-client originate contract ...` usando o código e storage gerados.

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
python deploy.py

# Windows (PowerShell)
$env:SMARTPY_OUTPUT_DIR = ".\output"
python deploy.py
```

Saída esperada:

- `contracts/output/factory_deploy/step_001_cont_0_contract.tz` — código Michelson do contrato.
- `contracts/output/factory_deploy/step_001_cont_0_storage.tz` — storage inicial em Michelson.

O script `deploy.py` usa o módulo `factory` e define storage inicial (ex.: `platform_wallet`, `platform_fee` para testnet).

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

## 10. Deploy com Node.js (Taquito) — alternativa ao octez-client

Se não tiveres o octez-client instalado, podes originar com um script Node que usa Taquito (já no projeto):

1. **Compilar** o contrato (via WSL, ver secção 5).
2. **Obter tez** na Shadownet (faucet, secção 6).
3. Criar `.env` a partir do template e preencher a chave:
   ```bash
   # Linux/macOS
   cp .env.example .env
   # Windows (PowerShell)
   Copy-Item .env.example .env
   ```
   Editar `.env` e colar a tua chave em `DEPLOYER_PRIVATE_KEY=edsk...`. (O ficheiro `.env` não é commitado.)

4. Executar o deploy:
   ```bash
   npm run deploy:factory
   ```
   O script carrega automaticamente as variáveis de `.env`. Também podes definir `TEZOS_RPC_URL` e `DEPLOYER_PRIVATE_KEY` só na shell se preferires.

O script lê os ficheiros em `contracts/output/factory_deploy/` e imprime o endereço KT1... após confirmação.

---

## 11. Após o deploy (guardar endereço e configurar app)

- **Guardar o endereço do factory (KT1...)** — será usado na app como `NEXT_PUBLIC_FACTORY_ADDRESS`.
- **Configurar a app** para usar a Shadownet:
  - `NEXT_PUBLIC_TEZOS_RPC_URL=https://rpc.shadownet.teztnets.com`
  - Beacon (ou outra wallet) deve estar configurada para a rede **Shadownet** para assinar transações na mesma rede (verificar suporte da wallet).
- **Verificar no explorador:** se existir explorador público para Shadownet, usar o endereço KT1... para confirmar o contrato e as chamadas.

---

## 12. Referências no repositório

- **Compilação e deploy:** `contracts/README.md` (secção "Compiling for Deployment" e "Deploying to Testnet").
- **Script de compilação:** `contracts/deploy.py`.
- **Especificação do contrato:** `docs/arquitetura/contrato-factory.md`.
- **Roadmap Fase 1 (deploy na testnet):** `docs/arquitetura/roadmap-fase-1.md` — bloco "2. Deploy do factory na testnet".
- **Referências externas (testnets):** `docs/referencias.md`.
