# APIs (Route Handlers)

Todas as rotas em `src/app/api/`. Utilizam a **API pública do objkt.com (v3, GraphQL)** para dados de coleções e tokens.

## Data source: objkt.com

- **Endpoint GraphQL:** `https://data.objkt.com/v3/graphql`
- **Documentação:** [https://data.objkt.com/docs/](https://data.objkt.com/docs/)
- **Explorer:** [https://data.objkt.com/explore/](https://data.objkt.com/explore/)
- **Limites:** 120 req/min, max 500 results por query (paginar por pk/id)

### Entidades usadas

| Entidade | Uso no projeto |
|----------|-----------------|
| `fa` | Coleções (FA2): contract, name, logo, items, editions, creator_address |
| `token` | Tokens: token_id, name, thumbnail_uri, supply, creators (creator_address) |
| `token_creator` | Coleções onde o endereço é criador de tokens (colaborações) |
| `token_holder` | Tokens held por endereço com quantity > 0 |
| Burn address | `tz1burnburnburnburnburnburjAYjjX` — holders para calcular editions em circulação |

## Rotas

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/created/contracts?creator=<address>` | Coleções (FA2) criadas pelo endereço (objkt). |
| GET | `/api/created/tokens?contract=<addr>` | Tokens de uma coleção (objkt); exclui tokens 100% queimados. |
| POST | `/api/redeem` | Body: `{ redeemContract, userAddress, tokenId }`. Transferência FA2 do criador para o utilizador (Taquito). |
| GET | `/api/wallet/[address]/tokens` | Tokens (NFTs) held pelo endereço. Em redes onde o TzKT devolve listas vazias (ex.: Shadownet), a app usa **fallback RPC** (`src/lib/fa2-rpc.ts`, `src/lib/tzkt.ts`) para obter balances do contrato FA2. |

## Client-side: `src/lib/objkt.ts`

O formulário `/create` usa diretamente o cliente GraphQL em `src/lib/objkt.ts`:

| Função | Descrição |
|--------|-----------|
| `fetchCreatedCollections(address)` | Coleções onde `fa.creator_address = address`. |
| `fetchCreatorCollections(address)` | Coleções onde o endereço aparece em `token_creator` (co-criador). |
| `fetchAllUserCollections(address)` | Merge das duas acima (deduplicado por contract). |
| `fetchCollectionTokens(contract)` | Tokens da coleção; inclui `creators { creator_address }` e holders do burn address; exclui tokens com 0 editions em circulação. |
| `fetchHeldTokens(address)` | Tokens held pelo endereço com quantity > 0. |
| `ipfsToHttp(uri)`, `pickImageUri(token)` | Helpers para URIs de imagem. |

Tipos exportados: `ObjktCollection`, `ObjktToken` (com `creatorAddresses`, `availableEditions`), `ObjktHeldToken`.

## Simulação (sem API)

O fluxo de **simulação** (Create → Home) não usa estas APIs para o esquema: o `SimulationScheme` é montado no cliente e guardado em **localStorage** (`src/lib/simulation-scheme.ts`). A home lê o esquema no carregamento e exibe os tokens (imagens reais já vêm no esquema).

## Variáveis de ambiente (backend)

| Variável | Uso |
|----------|-----|
| `CREATOR_PRIVATE_KEY` | Assinante (InMemorySigner) para a API de redeem. |
| `CREATOR_ADDRESS` | Endereço "from" nas transferências de redeem. |
| `TEZOS_RPC_URL` | (Opcional) RPC Tezos; default usado no redeem. |

## Dinâmica

- API routes que dependem de params/request exportam `dynamic = 'force-dynamic'`.
- Redeem usa Taquito + InMemorySigner no servidor; sem `CREATOR_PRIVATE_KEY` o redeem falha.

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
