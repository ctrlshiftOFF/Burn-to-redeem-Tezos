# Distribuir o teste da comunidade sem abrir a porta

**Para quem:** quem vai convidar as pessoas. Não é a ficha que o tester preenche.  
**Ficha:** [community-test-form.md](community-test-form.md) (em inglês, para quem testa).  
**Idioma deste guia:** português. O restante da documentação do repositório continua em inglês.

---

## 1. O que já dá para mostrar

A ficha cobre o fluxo de jogador e de criador: burn, redeem, página do celular sem scroll, e os casos visuais desta rodada.

No celular, a pessoa olha:

- cantos quadrados, sem pílulas
- a faixa de texto no pé da janela de atividade (DEPLOY, INDEX, BATCH, STATUS, GUIDE)
- o GIF animando na confirmação
- o gesto que não gruda ao trocar Burn e Redeem
- a grade de seleção, três por linha, barra de status no topo
- o banner âmbar do wizard quando um passo está inválido

No computador o terminal de três painéis está pronto para essa leitura. O celular tem um erro aberto: burn ou redeem pode fazer a carteira dizer que o contrato não existe. Isso entra no teste como falha conhecida, não como surpresa para esconder.

## 2. O que ainda bloqueia o convite

A Factory desta rodada **não está implantada**. As configs de deploy ainda estão pendentes. O site pode já estar na Vercel. Um link no ar sem o contrato certo só produz erro de carteira e feedback inútil.

Não mande ninguém queimar ou resgatar até:

1. A Factory nova estar no ar na Shadownet.
2. `NEXT_PUBLIC_FACTORY_ADDRESS` (e o deploy da Vercel) apontarem para esse contrato.
3. O endereço na ficha bater com esse contrato. Campanhas de um KT1 antigo não servem para esta rodada.

## 3. O que se quer desta rodada

As pessoas são profissionais e conhecidos com quem o contato é fino. O objetivo é o máximo de feedback útil, sem obrigar um formulário a cada toque.

Uma sessão boa é: a pessoa usa o produto, anota só o que quebrou, e no fim deixa um relato curto. A ficha inteira fica com quem quiser ir fundo. Não é lição de casa obrigatória.

## 4. Opções

| Opção | A favor | Contra | Esforço | Encaixa aqui? |
|-------|---------|--------|---------|----------------|
| Link aberto | Zero atrito. Qualquer um entra. | O grupo tem cerca de 100 pessoas. O link vaza. Você não controla quem queima o quê, nem quem devolve feedback. | Baixo | Não como porta da frente |
| Convite de 5 a 10 | Você escolhe quem responde. Dá para cobrar um relato no fim sem ser invasivo. | Pouca diversidade de celular. Alguém pode sumir. | Baixo | Sim, é o núcleo |
| Whitelist: conectar a carteira e assinar | O endereço `tz1` vira a credencial. Compartilhar o link não basta. Você vê quem entrou. | Precisa de um portão no app e de uma lista. A pessoa precisa ter Temple e um pouco de tez de teste. | Médio | Sim, depois do deploy |
| Janela com data para fechar | Cria prazo. O link velho morre. | Sozinha não impede vazamento enquanto está aberta. | Baixo | Sim, como complemento |
| Código de acesso | Rápido de explicar. | Código vaza no mesmo grupo. Não amarra a pessoa. | Baixo | Fraco demais sozinho |
| Teto de cerca de 20 pessoas | Cabe na sua capacidade de ler relato. | Exige contagem. Sem whitelist, o teto é honra. | Baixo | Sim, como limite |

## 5. Recomendação

Junte três coisas. Não use o link aberto como convite do grupo.

1. **Convite direto para 5 a 10 pessoas.** Mensagem pessoal, não post no grupo de 100. Se a primeira leva devolver relato, abra mais vagas até cerca de 20. Pare aí nesta rodada.
2. **Whitelist por assinatura da carteira.** A pessoa conecta, assina um recado fixo (“quero entrar no teste”), e o app só libera burn, redeem e criar campanha se o `tz1` estiver na lista. O link da Vercel pode existir. Sem assinatura de um endereço autorizado, a ação on-chain não segue.
3. **Um feedback só no fim da sessão.** Não um formulário por botão. Três perguntas, em texto livre: o que quebrou, em qual aparelho, e se faria de novo. Quem quiser, preenche a ficha. Quem não quiser, o relato curto já serve.

A janela de tempo entra por cima: a lista vale por uns sete dias. Depois o portão fecha, mesmo que o site continue no ar.

Código de acesso fica de fora. Ele não segura um grupo que já troca link.

## 6. O que pedir, sem formulário por ação

Na mensagem do convite, deixe explícito:

- É testnet. O tez é de faucet. Queimar some com o token de teste de propósito.
- Desktop está liberado para o fluxo inteiro.
- No celular, se a carteira disser que o contrato não existe, anote burn ou redeem e cole a frase. Não precisa insistir.
- Não preencha a ficha item por item, a menos que queira. No fim, responda só isto:
  1. O que quebrou ou confundiu?
  2. Foi no computador ou no celular? Qual aparelho e navegador?
  3. O que você olharia de novo?

A ficha continua útil para você: os blocos D (celular), G (burn) e H (redeem) são o roteiro, não a obrigação de quem foi convidado.

## 7. Próximos passos

### 7.1 Configs do deploy da Factory

Antes de qualquer convite:

- Fechar as configs de deploy que ainda estão pendentes e originar a Factory na Shadownet. O passo a passo está em [deploy-shadownet.md](deploy-shadownet.md).
- Copiar o KT1 novo para `NEXT_PUBLIC_FACTORY_ADDRESS` no ambiente da Vercel e no `.env` local. Não reutilizar o KT1 de julho nem um endereço que a ficha cite só porque estava na máquina de desenvolvimento.
- Atualizar o endereço e o link do explorer em [community-test-form.md](community-test-form.md) para o contrato desta rodada.
- Confirmar no computador: criar uma campanha, burn e redeem. Só então o convite sai.

### 7.2 Portão da whitelist

Quando o contrato estiver no ar:

- Lista curta de `tz1`, fora do código se der (variável de ambiente ou config), para você incluir e tirar gente sem novo deploy de contrato.
- Na entrada, a carteira assina um recado fixo. O app guarda o endereço que assinou e compara com a lista.
- Quem não está na lista vê a interface e uma frase clara: o teste está fechado. Não deixa a transação ir para a carteira.
- Teto de cerca de 20 endereços. A lista nasce com 5 a 10.
- Data de expiração na config. Passou o dia, o portão recusa mesmo um endereço que estava na lista.

Isso não substitui o deploy. Whitelist em cima de uma Factory inexistente só muda a frase do erro.

### 7.3 Coletar o feedback

- Um único pedido no fim, as três perguntas da seção 6. Pode ser resposta na mesma conversa em que você convidou.
- Não mande a ficha de centenas de linhas como primeiro passo. Ofereça o arquivo a quem disser que quer ir caso a caso.
- Separe o que chegou do celular. O erro de contrato já é conhecido. O resto do relato do celular (faixa, GIF, gesto, grade, banner) é o que esta rodada ainda não viu num aparelho de verdade.

## 8. O que não fazer nesta rodada

- Postar o link da Vercel no grupo de cerca de 100 pessoas.
- Pedir a ficha completa como condição para participar.
- Tratar o erro de contrato no celular como falha nova de cada tester.
- Convidar para burn e redeem antes do deploy da Factory e da troca do endereço no app e na ficha.

## 9. Automação do kit de teste

A whitelist da seção 7.2 só abre a porta. O kit tira o resto do trabalho manual: a pessoa não espera você mandar token por token.

O fluxo é um contrato simples, à parte da Factory:

1. A pessoa conecta a carteira e assina.
2. O contrato confere o `tz1` com a lista de autorizados. Quem está fora é recusado na entrada. A lista é um mapa de endereços, e a checagem acontece antes de qualquer envio — o mesmo papel de um mapping com modifier.
3. Se o endereço passar, um único fluxo entrega o kit: mint ou transferência dos tokens de teste e dos NFTs para a carteira dela.

O botão na prática é “pegar o kit completo”. Numa ida só a pessoa fica com o que precisa para exercitar burn, redeem e a coleção visual (a grade, o GIF, a confirmação). Sem isso, cada convidado depende de você mintar no Objkt e transferir na mão.

Isso vem depois da Factory no ar. Kit sem campanha não dá burn nem redeem. O teto continua o mesmo: cerca de 20 endereços, começando por 5 a 10. Quem não está na lista não recebe o kit e não segue para a transação.
