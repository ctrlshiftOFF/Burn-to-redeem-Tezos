# Setup e execução

- **[Deploy na Shadownet](deploy-shadownet.md)** — Guia de estudo e passos para fazer deploy do contrato Factory na testnet Shadownet (Tezos, recomendada).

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

Para uso completo (redeem e APIs que dependem do criador):

- `.env.local` (ou ambiente):
  - `CREATOR_PRIVATE_KEY` — chave do criador (redeem).
  - `CREATOR_ADDRESS` — endereço do criador (redeem).
  - Opcional: `TEZOS_RPC_URL`.

Ver [APIs – Variáveis de ambiente](../apis/README.md#variáveis-de-ambiente-backend).

Para apenas **front + simulação** (Create e Home em modo simulação) não é necessário configurar chaves; a wallet Beacon é usada só no browser para conectar no Create.

## Observações

- Sem `CREATOR_PRIVATE_KEY`, a API `/api/redeem` não consegue assinar; o build pode mostrar aviso.
- O front usa Beacon (wallet no browser); não é necessário configurar chave no front para conectar carteira.
- Imagens externas: `next.config.js` inclui `remotePatterns` para `placekitten.com` e `ipfs.io` (imagens dos tokens).
