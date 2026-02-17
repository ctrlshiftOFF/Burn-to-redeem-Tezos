# Schemas e links partilháveis

Este documento descreve como funciona o conceito de **um link partilhável por schema** e como o sistema pode suportar **várias páginas de burn/redeem ao mesmo tempo**. Inclui as opções de arquitetura (com ou sem base de dados) e critérios para escolher o caminho.

---

## 1. Objetivo

- Sempre que o utilizador **cria um schema**, deve ser gerado um **link** que ele possa partilhar.
- Qualquer pessoa que abra esse link acede à interface de burn/redeem **desse schema** e pode queimar (e resgatar) se quiser.
- O sistema tem de suportar **múltiplas “páginas”** de burn/redeem em paralelo (um link por schema, muitos schemas ao mesmo tempo).

---

## 2. Como funciona (conceito)

### Um link por schema

- Ao **criar um schema**, o sistema persiste os dados (nome, contrato, tokens, limites, metadata, etc.) e obtém um **identificador único** (por exemplo `schemaId` ou `slug`).
- O **link partilhável** usa esse identificador na URL, por exemplo:
  - `https://teu-dominio.vercel.app/burn/abc123`
  - ou `https://teu-dominio.vercel.app/schema/meu-evento-2025`

### O que acontece quando alguém abre o link

1. A pessoa abre o link → entra numa **rota dinâmica** (por exemplo `/burn/[schemaId]`).
2. A página:
   - Lê o `schemaId` (ou slug) na URL.
   - Pede ao backend (ou a outro recurso) os dados do schema com esse id.
   - Recebe a configuração (contrato, tokens que podem ser queimados, recompensa, etc.).
   - Renderiza a **mesma interface de burn/redeem** já existente, mas **carregada com os dados desse schema**.

Ou seja: a mesma UI de burn/redeem é **reutilizada**; o que muda é apenas **qual schema** está a ser carregado (definido pela URL).

### Várias páginas ao mesmo tempo

- **Cada URL é uma “página” diferente:** `/burn/schema-a` é o schema A, `/burn/schema-b` é o schema B.
- Não é necessário uma única “página global” de burn/redeem: cada aba ou partilha é independente.
- O sistema suporta tantas “páginas” quantos schemas existirem; não há conflito. A rota dinâmica `/burn/[schemaId]` e o carregamento do schema por id resolvem isso.

---

## 2.1. Noções de blockchain neste contexto

Para conseguires decidir entre as alternativas, ajuda ter uma ideia clara do que está a acontecer na chain. Isto é uma simplificação focada na tua app.

### O que é um “contrato” na Tezos?

- Um **contrato** é um programa que está guardado na blockchain. Tem:
  - **Endereço** — identificador único (ex.: `KT1ABC123...`). É o “nome” do contrato na rede.
  - **Storage (armazenamento)** — dados permanentes: ex. “quais tokens podem ser queimados”, “qual o token de recompensa”, “quantos resgates já houve”, etc.
  - **Entrypoints (pontos de entrada)** — funções que qualquer um pode chamar: ex. `burn`, `redeem`. Chamar uma entrypoint = enviar uma **transação** para o contrato.

### O que é “fazer deploy” de um contrato?

- **Deploy** = publicar um **novo** contrato na blockchain (o código + o storage inicial).
- Quem faz o deploy **paga as taxas** (gas) dessa transação. Na Tezos isso é tipicamente o **utilizador** (ou a plataforma, se quiseres subsidiar).
- Depois do deploy, o contrato tem um **endereço novo**. Esse endereço é estável: quem tiver o link com esse endereço pode sempre falar com esse contrato.

### Ler vs escrever na chain

| Ação | Quem paga? | O que acontece |
|------|------------|----------------|
| **Ler** o storage do contrato ou chamar uma “view” | Ninguém (a app chama o RPC do nó; é gratuito para o utilizador) | A app fica a saber “quais tokens queimar”, “qual recompensa”, etc. |
| **Escrever** (chamar `burn`, `redeem`, ou “criar campanha” no factory) | Quem **assina** a transação (normalmente o utilizador) | O estado na chain muda; há custo em tez (taxas). |

Para a tua app: **mostrar** a página de burn/redeem = ler do contrato (gratuito). **Queimar** ou **resgatar** = o utilizador assina e paga a tx.

### Quem pode fazer o quê, em resumo

- **Criar um novo “schema”** pode ser:
  - O **utilizador** faz deploy de um contrato (ele paga o deploy), ou
  - O **utilizador** chama uma entrypoint num **factory** (“criar campanha”; ele paga essa tx, normalmente mais barata que um deploy), ou
  - O **utilizador** preenche um formulário e a **plataforma** guarda na BD (e, se quiseres, mais tarde há um contrato associado — deployado por ti ou por ele).
- **Abrir o link e queimar/resgatar** é sempre: a app lê o contrato (ou a campanha no factory), mostra a UI, e quando o utilizador queima/resgata é **ele** que assina e paga essa transação.

Com isto consegues ver a diferença entre “o utilizador faz deploy de um contrato por schema” e “o utilizador só regista uma campanha num factory” ou “o utilizador só preenche um form e a config fica na BD”.

---

## 3. Onde guardar o schema? Preciso de base de dados?

**Não és obrigado a ter base de dados.** Depende de onde quiseres persistir o schema e como queres que o link funcione. Há três caminhos principais.

### Opção 1: Só on-chain (sem BD)

- O “schema” é o **próprio contrato** na Tezos (o endereço do contrato).
- O link é algo como: **`/burn/[endereçoDoContrato]`**.
- A app lê a configuração do contrato (e, se existir, metadados ou indexer).
- **Vantagens:** Não precisas de servidor teu nem de BD; mais descentralizado.
- **Desvantagens:** Cada “schema” é um contrato deployado; criar schema = fazer deploy de contrato (ou usar um factory). O link partilhável é o endereço do contrato (menos amigável).

### Opção 2: Base de dados (backend teu)

- Quando o utilizador “cria um schema”, guardas os dados numa **base de dados** e geras um **id** (ex.: `abc123`).
- O link é: **`/burn/abc123`** (ou um slug legível).
- A página `/burn/abc123` chama o teu backend (“dá-me o schema com id abc123”) e mostra a interface com esses dados.
- **Vantagens:** Links curtos e legíveis; podes alterar dados sem mexer no contrato; histórico, listagem “meus schemas”, analytics.
- **Desvantagens:** Precisas de servidor + BD (ex.: Vercel + Postgres, Supabase, etc.).

### Opção 3: Híbrido (sem BD, armazenamento partilhável)

- Guardas o schema num **ficheiro JSON** (ou formato semelhante) e publicas num sítio com URL estável, por exemplo:
  - **IPFS** (o “id” é o hash do ficheiro),
  - ou **GitHub Gist** / outra URL pública.
- O link seria: **`/burn?url=...`** ou **`/burn/[hashIPFS]`**.
- A app, ao abrir o link, vai buscar esse JSON e monta o schema.
- **Vantagens:** Sem BD; pode ser gratuito (IPFS, Gist).
- **Desvantagens:** Links menos bonitos (URL longa ou hash); menos controle e menos features (listagem, histórico) do que com BD.

---

## 4. Que caminho escolher?

| Objetivo | Caminho recomendado |
|----------|----------------------|
| **Mais simples, sem manter servidor/BD** | **Opção 1** (só on-chain) ou **Opção 3** (IPFS/Gist). |
| **Links bonitos, listagem de schemas, controle total** | **Opção 2** (BD). |

Resposta direta:

- **Não és obrigado a ter BD.**
- O “caminho” é: decidir **onde** o schema fica guardado (on-chain, BD ou ficheiro/IPFS) e fazer o link apontar para esse sítio (contrato, id na API, ou URL do ficheiro).
- Se quiseres o mais simples **sem BD**, os caminhos mais claros são:
  - **Link = endereço do contrato** (Opção 1), ou
  - **Link = URL de um JSON no IPFS/Gist** (Opção 3).

---

## 5. Resumo

| Tópico | Resposta |
|--------|----------|
| **Link por schema** | Um identificador (id, slug ou endereço) na URL; cada schema = um link. |
| **Múltiplas páginas** | Cada URL carrega o seu schema; a mesma UI é reutilizada; não há conflito. |
| **Preciso de BD?** | Não obrigatório. Opções: só on-chain, BD, ou ficheiro (IPFS/Gist). |
| **Escolha** | Sem BD → Opção 1 ou 3; com links bonitos e controle → Opção 2. |

---

## 5.1. Esclarecimentos: contrato como link, factory, e porquê (não) usar BD

As secções abaixo explicam **como** cada coisa funciona (contrato como link, factory, papel da BD). A “melhor” alternativa depende do que quiseres para o produto (quem paga, que tipo de link, se queres listagem/analytics); não há uma resposta única. No final há um **Guia para decidir** com perguntas que ajudam a escolher.

### “O contrato ser o link” — o que significa na prática?

O **link** é só a URL da tua app + o **endereço do contrato**. Na Tezos um contrato tem um endereço tipo `KT1ABC123...` (cerca de 36 caracteres).

**Exemplo concreto:**

1. O criador faz deploy de **um contrato** para a campanha “Evento 2025”. O contrato fica com o endereço `KT1Xyz789...`.
2. O **link partilhável** que ele dá às pessoas é:  
   `https://teu-app.com/burn/KT1Xyz789...`
3. Quando alguém **abre esse link**:
   - A app lê da URL: “o contrato é `KT1Xyz789...`”.
   - A app liga à blockchain (RPC) e pergunta ao contrato: “quais tokens podem ser queimados? qual é a recompensa? quais os limites?”.
   - O contrato responde (através do seu **storage** e das suas **entrypoints**).
   - A app mostra a interface de burn/redeem **com esses dados**. O utilizador queima e resgata; as transações vão para **esse** contrato.

Ou seja: **não há ficheiro nem BD a dizer “o schema do evento 2025 é X”**. O “schema” **é** o próprio contrato. O link só diz à app: “fala com **este** contrato”. A app pergunta tudo ao contrato e mostra a UI em função disso. O contrato é a única fonte de verdade.

Resumo: **link = URL da app + endereço do contrato**. O “schema” é o que está dentro do contrato (storage + lógica).

---

### O que é um “contrato factory”?

Há duas formas de ter vários schemas/campanhas:

| Modelo | O que é | Link típico |
|--------|---------|-------------|
| **Um contrato por schema** | Cada campanha = um contrato deployado. Campanha “Evento 2025” = contrato A; campanha “Drop Verão” = contrato B. | `/burn/KT1ContratoA` e `/burn/KT1ContratoB` |
| **Factory** | Um **único** contrato deployado que guarda **várias** campanhas no seu storage (campanha 1, 2, 3, …). Criar nova campanha = chamar uma entrypoint do factory (“criar campanha com estes parâmetros”), não fazer deploy de um contrato novo. | `/burn/KT1Factory/1`, `/burn/KT1Factory/2` (o número é o id da campanha dentro do factory) |

**Factory em poucas palavras:** é um contrato que “cria” e gere muitas campanhas **dentro** dele. O endereço é um só (`KT1Factory`); o que muda é o **id** da campanha (1, 2, 3…). A app pergunta ao factory: “dá-me os dados da campanha 2” e o factory devolve a config dessa campanha.

**Quando faz sentido:** Factory é útil se queres **muitas** campanhas e queres evitar fazer deploy de um contrato novo por cada uma (custos, gestão). Em troca, a lógica e o storage ficam mais complexos.

---

### Qual é a melhor alternativa? (comparação neutra)

Não há uma única “melhor” escolha; depende de **quem faz o quê** e do que queres oferecer. As três abordagens em termos de **quem faz deploy / quem paga** e **que link o utilizador recebe**:

| Abordagem | O que o utilizador faz ao “criar schema” | Quem paga o quê? | Link que ele partilha |
|-----------|------------------------------------------|------------------|------------------------|
| **Um contrato por schema** | Faz **deploy** de um contrato (a app guia; a wallet dele assina). | O **utilizador** paga o deploy (taxa de criar contrato). | `/burn/KT1...` (endereço do contrato). |
| **Factory** | Chama a entrypoint do factory “criar campanha” com os parâmetros (uma transação, não um deploy novo). | O **utilizador** paga **uma tx** (geralmente mais barata que um deploy). O factory já está deployado (por ti ou por outro). | `/burn/KT1Factory/1` (endereço do factory + id da campanha). |
| **BD (backend)** | Preenche o formulário; a app guarda na BD e gera um slug. O contrato pode ser deployado depois (por ele ou por ti) ou já existir. | O **utilizador** pode não pagar nada no “criar” (só quando queimar/resgatar). Tu pagas/geres o servidor e a BD. | `/burn/evento-2025` (slug legível). |

- **Um contrato por schema:** Mais simples de raciocinar (1 schema = 1 contrato). O utilizador é dono do contrato. O custo por schema é o de um deploy. Sem BD.
- **Factory:** Um único contrato (o factory) para muitas campanhas; criar schema = uma tx. Custo por campanha normalmente menor que um deploy. Contrato factory é mais complexo de desenhar e manter. Sem BD para a config da campanha (está no storage do factory).
- **BD:** Links bonitos, listagem “meus schemas”, analytics, alterar texto/imagem sem mexer na chain. Em troca: precisas de backend e BD; a “fonte de verdade” para a config pode ser a BD (e o contrato só para executar queima/redeem) ou pode haver um contrato por schema cujo endereço guardas na BD.

Nenhuma destas opções é “errada”. A melhor **para ti** depende de: queres que o utilizador pague o deploy/tx ao criar? Queres links legíveis sem BD? Queres listar “meus schemas” e analytics? A secção **“Guia para decidir”** abaixo ajuda a escolher.

---

### Porquê usar BD se posso fazer só com contratos?

**Não precisas de BD para o fluxo core.** Podes fazer tudo só com contratos: o link é o endereço do contrato; a app lê tudo da chain.

A BD serve só para **conveniências extra**, não para “o schema existir”:

| Com BD | Sem BD (só contratos) |
|--------|------------------------|
| Link legível: `/burn/evento-2025` | Link: `/burn/KT1Xyz789...` (endereço) |
| Listagem “meus schemas” sem ler a chain | Para listar, a app teria de saber quais contratos mostrar (ex.: indexer ou o criador guarda os endereços noutro sítio) |
| Alterar nome/descrição/imagem do schema sem mexer no contrato | Nome/descrição/imagem ou vêm do contrato/metadados (ex.: IPFS no contrato) ou ficam fixos no deploy |
| Analytics (quantas pessoas abriram o link, etc.) | Não há, a menos que uses outro serviço |

**Resposta directa:** Usas BD **só se** quiseres links bonitos, listagens centralizadas e analytics. Se fizeres tudo on-chain (um contrato por schema ou factory), **não precisas de BD** para o fluxo funcionar: o link é o endereço (ou factory + id) e a app lê tudo da chain.

---

### Guia para decidir (perguntas que ajudam)

Responde mentalmente a isto; a resposta encaixa melhor numa das três abordagens:

| Se quiseres… | Abordagem que costuma encaixar |
|--------------|-------------------------------|
| **Zero backend/BD; o utilizador paga o deploy e é dono do contrato** | Um contrato por schema. Link = endereço do contrato. |
| **Zero backend/BD; custo por “criar schema” mais baixo para o utilizador** | Factory. O utilizador paga uma tx (criar campanha), não um deploy. Link = factory + id. |
| **Links legíveis** (`/burn/meu-evento`) **ou listagem “meus schemas” ou analytics** | BD (e eventualmente um contrato por schema ou factory para executar queima/redeem). |
| **Entender primeiro como a chain funciona, sem adicionar BD** | Começar com **um contrato por schema** ou **factory**; a app só lê da chain e o link é o identificador on-chain. |

Não precisas de decidir “para sempre”. Podes começar com uma abordagem (ex.: um contrato por schema, link = endereço) e, se mais tarde quiseres links bonitos ou listagem, introduzir um backend/BD que mapeie slug → endereço do contrato.

---

## 6. O que é mais utilizado? Como a Manifold.xyz lida com isso?

### Manifold.xyz (Ethereum)

A Manifold é uma referência em burn-to-redeem para NFTs (ERC-721 / ERC-1155). O modelo deles é:

- **URL partilhável:** `app.manifold.xyz/br/[campaign-name]`  
  Ou seja: um **slug legível** (nome da campanha) no path, não o endereço do contrato.

- **Onde fica a configuração:** O criador configura a campanha no **Manifold Studio** (burnable token, redeem token, datas, limites, multi-token burns). Essa configuração fica associada a uma “campanha” identificada pelo slug. Na prática, a Manifold tem **backend/serviço** que guarda (ou resolve) a configuração da campanha e a entrega à app quando alguém abre o link.

- **Conclusão:** É o equivalente à **Opção 2 (base de dados / backend)**:
  - Link curto e legível (`/br/nome-da-campanha`).
  - A app pede ao backend “dá-me a campanha X” e mostra a página de burn/redeem com esses dados.
  - A execução (queima e mint) é on-chain; a **descoberta** e a **configuração** da campanha são feitas via backend/slug.

Referências: [Burn Redeem App (Manifold Docs)](https://docs.manifold.xyz/v/manifold-studio/apps/burn-redeem-app), [Create a Burn Redeem campaign (Help)](https://help.manifold.xyz/en/articles/9387352-create-a-burn-redeem-campaign).

### Padrão na indústria

- **Plataformas tipo Manifold:** Usam **backend + slug na URL** para campanhas partilháveis: a configuração (o que queimar, o que resgatar, regras) fica num serviço deles; o link é estável e legível.
- **Standards on-chain (ex.: Ethereum):** O **ERC-7498 (NFT Redeemables**, OpenSea) define como *redemptions* funcionam on-chain (mint, eventos, contexto), mas a **descoberta** de campanhas (qual contrato, quais tokens, regras) pode ser:
  - **On-chain** (getters, eventos no contrato), ou
  - **Off-chain** (base de dados, metadados, “redemption hash” + signer para bens físicos).
- Na prática, o mais comum para “partilhar um link para uma página de burn/redeem” é:
  - **Backend/serviço** que guarda a configuração da campanha e mapeia **slug ou id** → config.
  - **On-chain** como fonte de verdade para a **execução** (queima e redeem); **off-chain/backend** para **links bonitos**, listagem, edição de copy e analytics.

### Resumo para o nosso projeto

| Abordagem | Quem usa / quando |
|-----------|--------------------|
| **Backend + slug (Opção 2)** | Manifold e muitas plataformas “productizadas”; links do tipo `/br/campaign-name`. |
| **Só on-chain (Opção 1)** | Projetos mais minimalistas ou quando cada “schema” é um contrato; link = endereço do contrato. |
| **Híbrido IPFS/Gist (Opção 3)** | Projetos que querem partilha sem manter BD própria; link = hash ou URL do JSON. |

Para algo **parecido ao Manifold** (link partilhável por campanha/schema, fácil de ler e de gerir), o caminho mais alinhado com o que é **mais utilizado atualmente** é a **Opção 2 (base de dados / backend)** com um **slug ou id** na URL (ex.: `/burn/meu-evento-2025`).

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-17*
