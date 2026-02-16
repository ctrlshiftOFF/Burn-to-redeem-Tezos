# Setup e execução

- **[Deploy na Shadownet](deploy-shadownet.md)** — Guia para fazer deploy do contrato Factory na testnet Shadownet (Tezos, recomendada).
- **[Testar o factory na Shadownet](test-factory-shadownet.md)** — Teste e2e: criar campanha, depositar reward, queimar e resgatar (script Node).

## Pré-requisitos

- Node.js (versão compatível com Next.js 14)
- npm (ou yarn/pnpm)

## Instalação

```bash
npm install
```

## Desenvolvimento

```bash
npm run dev
```

Abre em `http://localhost:3000`.

- **Home:** `/` — interface Burn-to-Redeem (3 painéis). Com esquema de simulação (vindo de `/create`), mostra tokens reais e processo mock.
- **Create:** `/create` — formulário de esquema (coleções/tokens via objkt, simulação).

## Build de produção

```bash
npm run build
npm start
```

## Variáveis de ambiente

**Frontend (Shadownet / factory):**

- `NEXT_PUBLIC_FACTORY_ADDRESS` — endereço do contrato Factory (KT1...) deployado na testnet. Ver [Deploy na Shadownet](deploy-shadownet.md).
- `NEXT_PUBLIC_TEZOS_RPC_URL` — RPC da rede (ex.: `https://rpc.shadownet.teztnets.com`). Usado pelo Taquito/Beacon no browser.

**Backend (redeem e APIs que dependem do criador):**

- `.env.local` (ou `.env`): `CREATOR_PRIVATE_KEY`, `CREATOR_ADDRESS`; opcional: `TEZOS_RPC_URL`.  
  Ver [APIs – Variáveis de ambiente](../apis/README.md#variáveis-de-ambiente-backend).

Para apenas **front + simulação** (Create e Home em modo simulação) não é necessário configurar chaves; a wallet Beacon é usada só no browser. Para usar o factory on-chain, configurar `NEXT_PUBLIC_FACTORY_ADDRESS` e `NEXT_PUBLIC_TEZOS_RPC_URL`.

## Observações

- Sem `CREATOR_PRIVATE_KEY`, a API `/api/redeem` não consegue assinar; o build pode mostrar aviso.
- O front usa Beacon (wallet no browser); não é necessário configurar chave no front para conectar carteira.
- Imagens externas: `next.config.js` inclui `remotePatterns` para `placekitten.com` e `ipfs.io` (imagens dos tokens).

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-16*
