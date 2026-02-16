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
│   ├── create/
│   │   └── page.tsx           # Página /create (formulário de esquema)
│   ├── layout.tsx             # Layout raiz, TezosProvider, metadata
│   ├── page.tsx                # Página inicial (/) — BurnRedeemInterface em Suspense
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
    └── simulation-scheme.ts   # Tipo SimulationScheme, save/get/clear no localStorage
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

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-16*
