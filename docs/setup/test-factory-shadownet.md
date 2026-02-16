# Testar o factory na Shadownet (e2e)

Este guia descreve como **testar o contrato Factory** na Shadownet de ponta a ponta: criar campanha, depositar reward, queimar um token e resgatar.

## Objetivo

Validar que o factory deployado aceita:

1. **create_campaign** — registo dos parâmetros da campanha (token a queimar, token de recompensa, limites, etc.).
2. **deposit_reward** — ativação da campanha com tokens de recompensa em custódia.
3. **burn** — utilizador “queima” um token (entrega ao factory; o factory reencaminha para o endereço de queima e atribui 1 crédito de redeem).
4. **redeem** — utilizador resgata a recompensa usando o crédito obtido na queima.

O script de teste usa a **mesma chave** como criador e como utilizador (deployer), e um **token FA2 de teste** originado pelo próprio script (ou um token existente, se `FA2_TOKEN_ADDRESS` estiver definido).

## Pré-requisitos

- **Factory já deployado** na Shadownet (endereço em `NEXT_PUBLIC_FACTORY_ADDRESS` ou `FACTORY_ADDRESS` no `.env`).
- **Chave com tez** (`DEPLOYER_PRIVATE_KEY` no `.env`).
- **Token FA2 de teste compilado** (obrigatório se não usares um token existente):
  - No **WSL** (ou ambiente onde o SmartPy corre):  
    `cd contracts && SMARTPY_OUTPUT_DIR=./output python deploy_fa2.py`  
  - Deve existir `contracts/output/fa2_deploy/step_001_cont_0_contract.json` e `step_001_cont_0_storage.json`.

## Executar o teste

Na raiz do projeto:

```bash
npm run test:factory
```

Ou:

```bash
node scripts/test-factory-shadownet.js
```

O script:

1. Se **não** existir `FA2_TOKEN_ADDRESS` no `.env`: origina o contrato FA2 de teste (via RPC forging), usando o storage compilado com o endereço do deployer como admin.
2. Faz **mint** de dois tokens (token_id 0 e 1) para o deployer.
3. **create_campaign**: token 0 = queimar, token 1 = recompensa; limites 0 (ilimitado).
4. **deposit_reward**: ativa a campanha com 1 token de recompensa.
5. **burn**: deployer “queima” 1 unidade do token 0 (campaign_id 0).
6. **redeem**: deployer resgata (recebe 1 unidade do token 1).

Se tudo correr bem, a consola mostra: `E2E test passed: create_campaign → deposit_reward → burn → redeem.`

## Variáveis de ambiente

| Variável | Obrigatório | Descrição |
|----------|-------------|-----------|
| `TEZOS_RPC_URL` | Não | Default: `https://rpc.shadownet.teztnets.com` |
| `DEPLOYER_PRIVATE_KEY` | Sim | Chave com tez (edsk...). |
| `FACTORY_ADDRESS` ou `NEXT_PUBLIC_FACTORY_ADDRESS` | Sim | Endereço do factory (KT1...). |
| `FA2_TOKEN_ADDRESS` | Não | Se definido, o script não origina o FA2 e usa este contrato (tem de ter `mint`, `transfer`, `update_operators`). |

## Possíveis erros

- **FA2 token not compiled** — Correr `deploy_fa2.py` em WSL (ou definir `FA2_TOKEN_ADDRESS`).
- **invalid_signature** / **gas_limit_too_high** — Taquito pode ter incompatibilidades com o protocolo 024 na Shadownet nas chamadas ao contrato (não na originação). Ver [Deploy na Shadownet](deploy-shadownet.md) secção 10. Nesse caso, testar noutra rede ou aguardar atualização do Taquito/Beacon.
- **Missing FACTORY_ADDRESS** — Definir no `.env` o endereço do factory devolvido pelo deploy.

## Referências

- [Deploy na Shadownet](deploy-shadownet.md) — como fazer deploy do factory e do token.
- [Contrato Factory — Especificação](../arquitetura/contrato-factory.md).
- Script: `scripts/test-factory-shadownet.js`.

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-16*
