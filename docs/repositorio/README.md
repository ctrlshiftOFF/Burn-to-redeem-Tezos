# Organização do repositório

## Duas “apps” no mesmo repo

Na raiz do repositório existem:

1. **App principal (Burn to Redeem)**  
   - Configuração na **raiz**: `package.json`, `next.config.js`, `src/`, etc.  
   - Este é o sistema que implementa burn-to-redeem (UI em `/`, criar esquemas em `/create`, APIs em `src/app/api/`).

2. **Pasta `burn-to-redeem/`**  
   - É um **projeto Next.js separado**: tem seu próprio `package.json`, `next.config.ts`, `src/app/` (layout + page).  
   - Parece um app criado com “create-next-app” (layout com fontes Geist), **não** a aplicação de burn-to-redeem.  
   - Não contém a lógica de burn/redeem nem o formulário de criar esquemas.

## Por que `burn-to-redeem/` não entra no build principal

- O **build** é o da raiz: `npm run build` usa o Next e o `tsconfig` da raiz.
- O `tsconfig` da raiz foi ajustado para incluir apenas `src/**` (e arquivos de tipos na raiz).  
  Assim o TypeScript **não** compila a pasta `burn-to-redeem/`.
- Motivo: em `burn-to-redeem/src/app/layout.tsx` há import de `Geist` e `Geist_Mono` de `next/font/google`, que **não existem** nesse módulo, o que quebrava o build quando essa pasta era incluída.

Conclusão: **nada foi “removido” do sistema de burn-to-redeem**. O sistema que cria e usa burn-to-redeem é o app na **raiz** (`src/`). A pasta `burn-to-redeem/` é um app à parte; pode ser removida, corrigida (trocar fontes) ou mantida como projeto separado, conforme decisão do time.

## Resumo

| O quê | Onde está |
|-------|------------|
| App Burn to Redeem (Home, Create, APIs, objkt, simulação) | Raiz do repo (`src/`, `package.json` na raiz) |
| Outro app Next.js (template) | `burn-to-redeem/` |

A documentação de features, estrutura da home e APIs está em `docs/` (ver [README da documentação](../README.md)).
