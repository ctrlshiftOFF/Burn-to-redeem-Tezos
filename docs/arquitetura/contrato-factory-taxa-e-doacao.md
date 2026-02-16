# Contrato Factory — Opções de taxa e doação

Documento de design que descreve as possibilidades para cobrança de tez na criação de campanha: taxa fixa, doação opcional, repartição com community wallet e tratamento de excesso.

**Referências:** [Especificação do contrato](contrato-factory.md) · [Segurança](contrato-factory-seguranca.md)

---

## 1. Situação atual

- **Storage:** `platform_fee` (mutez), `platform_wallet`, `community_wallet`. Taxa e admin são alteráveis via `set_platform_fee` e `set_platform_wallet` (apenas o admin atual).
- **create_and_deposit(params):** criação atômica de campanha. Exige `sp.amount == platform_fee` (taxa exata); envia `platform_fee` para `platform_wallet`; valida e deposita os reward tokens numa única transação.
- **Tez em excesso:** resolvido. O contrato rejeita valores diferentes de `platform_fee` com `WRONG_FEE_AMOUNT`. Entrypoint **`withdraw_excess_tez`** (admin) permite sacar tez que tenha ficado preso de outro modo.
- **View `get_platform_fee`:** implementada. A UI lê a taxa em runtime antes de montar a transação.

---

## 2. Opções para o excesso de tez (mantendo taxa fixa)

Quando o criador envia **mais** do que `platform_fee`:

| Opção | Comportamento | Prós / contras |
|-------|----------------|-----------------|
| **A) Devolver** | Após enviar `platform_fee` à plataforma, calcular `excesso = sp.amount - platform_fee` e enviar o excesso de volta ao `sp.sender`. | Nada fica preso; usuário não perde tez por engano. |
| **B) Valor exato** | `assert sp.amount == platform_fee`; rejeitar com "WRONG_FEE_AMOUNT" se for diferente. | Contrato simples; não aceita “doação” nesta transação. UI deve montar a transação com o valor exato (ex.: lendo da view). |
| **C) Doação no contrato** | Deixar como está; o excesso fica no contrato. Documentar como “doação”. Opcionalmente, no futuro: entrypoint para o admin retirar o saldo do contrato para `platform_wallet`. | Simples hoje; tez fica preso até haver entrypoint de saque. |
| **D) Doação para a plataforma** | Enviar `platform_fee` para `platform_wallet`; se `sp.amount > platform_fee`, enviar também `(sp.amount - platform_fee)` para `platform_wallet`. | Todo o tez enviado vai para a plataforma; excesso = doação explícita. |

---

## 3. UI e contrato: como a UI sabe o valor da taxa?

- **Problema:** a taxa está no storage; a UI precisa do valor para montar a transação de `create_and_deposit` com o `amount` correto.
- **Solução recomendada:** adicionar uma **view** no contrato, ex.: `get_platform_fee()`, que retorna `self.data.platform_fee`.
- A UI chama essa view antes de montar a transação e usa o valor retornado como `amount` (ou como mínimo). Alternativa temporária: configurar o valor no front (ex.: `.env`) até existir a view.

---

## 4. Alterar a taxa e o admin — implementado

- **set_platform_fee(new_fee):** entrypoint restrito ao `platform_wallet`. O admin altera a taxa quando quiser, sem redeploy.
- **set_platform_wallet(new_wallet):** entrypoint restrito ao endereço atual em `platform_wallet`. Permite transferir o papel de admin (ex.: para multisig ou outra wallet).

---

## 5. Modelo “só doação” (sem taxa fixa)

- **Remover** o conceito de taxa mínima: não há `platform_fee`; o contrato aceita `sp.amount >= 0`.
- **UI:** um único campo para o criador preencher: “Valor em tez ao criar a campanha (opcional)” — pode ser 0.
- **Contrato:** recebe `sp.amount` e **reparte** entre plataforma e comunidade conforme um percentual em storage.
- **Storage:** em vez de `platform_fee`, usar algo como `platform_per_thousand` (nat 0–1000). Ex.: 800 = 80% para `platform_wallet`, 20% para `community_wallet`.
- **Lógica em create_and_deposit (quando sp.amount > 0):**
  - parte plataforma = `(sp.amount * platform_per_thousand) / 1000`
  - parte comunidade = `sp.amount - parte_plataforma` (evita perda por arredondamento)
  - `sp.send(platform_wallet, parte_plataforma)` e `sp.send(community_wallet, parte_comunidade)` (cada um só se > 0).
- Admin pode ter **set_platform_per_thousand** para alterar a repartição no futuro.

---

## 6. Modelo “taxa fixa + doação opcional”

- **Manter** `platform_fee`: valor mínimo obrigatório (ex.: 1 tez).
- **Doação:** tudo que o criador enviar além da taxa é “doação” e pode ser repartida entre plataforma e comunidade.
- **Storage:** `platform_fee`, `platform_wallet`, `community_wallet`, e **platform_per_thousand** (percentual da **doação** que vai para a plataforma; o resto para a comunidade).
- **Lógica em create_and_deposit:**
  - `assert sp.amount >= platform_fee`
  - Taxa: `platform_fee` vai 100% para `platform_wallet`.
  - Doação: `excesso = sp.amount - platform_fee`. Repartir o excesso: `platform_extra = (excesso * platform_per_thousand) / 1000`; `community_gets = excesso - platform_extra`.
  - Enviar para `platform_wallet`: `platform_fee + platform_extra`.
  - Enviar para `community_wallet`: `community_gets` (se > 0).
- **UI:** campo fixo “Taxa: X tez” (valor da view) + campo “Doação adicional (opcional): ___ tez”. Transação envia **taxa + doação** num único `amount`.

---

## 7. Resumo das combinações

| Cenário | Taxa fixa | Doação | Repartição | Contrato |
|---------|-----------|--------|------------|----------|
| Atual | Sim (`platform_fee`) | — | Tudo para plataforma | `create_and_deposit`; taxa exata + `withdraw_excess_tez` |
| A/B/C/D (§2) | Sim | Excesso tratado de 4 formas | Conforme opção | Ver §2 |
| Só doação (§5) | Não | Sim (valor livre) | % plataforma / % comunidade | `platform_per_thousand` |
| Taxa + doação (§6) | Sim | Sim (valor além da taxa) | Taxa → plataforma; doação → % | `platform_fee` + `platform_per_thousand` |

---

## 8. Checklist de implementação (por cenário)

- **View get_platform_fee:** §3 — **implementada**.
- **set_platform_fee / set_platform_wallet:** §4 — **implementados**.
- **Taxa exata + withdraw_excess_tez:** §2 opção B — **implementados**.
- **Só doação:** remover `platform_fee`, adicionar `platform_per_thousand` e lógica de repartição (§5); opcional `set_platform_per_thousand`.
- **Taxa + doação:** adicionar `platform_per_thousand`, manter `platform_fee`, implementar repartição da doação (§6); opcional `set_platform_per_thousand`.

---

*Documentação Burn-to-Redeem Tezos · 2025-02*
