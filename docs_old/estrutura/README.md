# Estrutura do código

## Raiz do projeto (app principal)

```
src/
├── app/
│   ├── api/                    # API Routes (ver docs/apis/)
│   │   ├── created/
│   │   │   ├── contracts/      # GET ?creator= — coleções criadas (objkt)
│   │   │   └── tokens/        # GET ?contract= — tokens da coleção (objkt)
│   │   ├── redeem/            # POST — transferência FA2 do criador para o utilizador
│   │   └── wallet/
│   │       └── [address]/tokens/  # GET — tokens held por endereço (objkt)
│   ├── burn/
│   │   └── [campaign_id]/
│   │       └── page.tsx       # Página /burn/[campaign_id] (dados do Factory, burn/redeem)
│   ├── create/
│   │   └── (wizard)           # Página /create (formulário → create_and_deposit ou simulação)
│   ├── layout.tsx             # Layout raiz, TezosProvider, metadata
│   ├── page.tsx               # Página inicial (/) — BurnRedeemInterface em Suspense
│   └── globals.css
├── components/
│   ├── burn-redeem-interface.tsx   # UI principal da home (3 painéis LCD, banner, simulação)
│   ├── forms/
│   │   └── create-scheme-form.tsx  # Formulário /create (coleções/tokens via objkt, simulação)
│   ├── sections/
│   │   ├── burn-section.tsx
│   │   └── redeem-section.tsx
│   ├── three-d/               # Cenas e modelos 3D (alavanca, etc.)
│   │   ├── background-elements.tsx
│   │   ├── glb-model-example.tsx
│   │   ├── lever-model.tsx
│   │   └── lever-scene.tsx
│   └── ui/                    # Botões, grid, efeitos, wallet
│       ├── energy-effect.tsx
│       ├── flame-animation.tsx
│       ├── lever-button.tsx
│       ├── tokens-grid.tsx
│       └── wallet-connect-button.tsx
├── context/
│   └── tezos-context.tsx      # TezosProvider, useTezos, wallet, burnableTokens, redeemableTokens
└── lib/
    ├── objkt.ts               # Cliente GraphQL objkt.com (coleções, tokens, creators, burn address)
    ├── objkt-endpoint.ts      # Endpoint/config objkt
    ├── simulation-scheme.ts   # Tipo SimulationScheme, save/get/clear no localStorage
    ├── factory.ts             # Helpers Factory (get_campaign, get_platform_fee, create_and_deposit, burn, redeem)
    ├── tzkt.ts                # TzKT API (balances, etc.); fallback quando vazio
    └── fa2-rpc.ts             # Fallback RPC para balances FA2 (ex.: Shadownet quando TzKT devolve [])
```

## Estrutura da página inicial (Home)

A home é toda renderizada por `BurnRedeemInterface`: banner do esquema, info de simulação (se existir), e três painéis (Controlo LCD + botões ON/OFF e Queimar, Burn selection, Redeem token). Ver descrição completa em **[Estrutura da Home](./home.md)**.

## Convenções

- Componentes em `src/components`, com subpastas por tipo (forms, sections, ui, three-d).
- Serviços e tipos partilhados em `src/lib`.
- Rotas em `src/app` (App Router).
- Alias `@/` aponta para `src/` (tsconfig).

## Outros ficheiros na raiz

- `next.config.js` (images: remotePatterns para placekitten, ipfs.io), `tailwind.config.js`, `tsconfig.json`, `postcss.config.js`
- `global.d.ts` (tipos globais)
- `public/` — assets estáticos (ex.: `toxic-img.jpg` para o fundo da home)

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
