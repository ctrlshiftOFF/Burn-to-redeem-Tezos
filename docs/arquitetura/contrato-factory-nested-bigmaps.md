# Nested big_maps e erro `unexpected_lazy_storage`

**Nota:** Este problema foi resolvido no contrato atual (storage achado com big_maps globais). O documento mantém-se como referência técnica e histórico.

---

## Problema

O deploy do Factory na Shadownet falha com:

```
(permanent) proto.024-PtTALLiN.michelson_v1.unexpected_lazy_storage
```

**Causa:** No Tezos, um valor dentro de um `big_map` **não pode** conter outro `big_map` (nem `sapling_state`). O nosso storage tem:

- `campaigns : big_map(nat, campaign)`
- Cada `campaign` contém `redeem_credits_per_address : big_map(address, nat)` e `redeems_per_address : big_map(address, nat)`

Ou seja, **big_maps dentro de big_maps**, o que o protocolo rejeita.

## Solução: achatar o storage

Em vez de guardar os dois mapas por endereço **dentro** de cada campanha, usar **big_maps globais** cuja chave inclui o `campaign_id`:

| Atual (inválido) | Proposto |
|------------------|----------|
| `campaigns[id].redeem_credits_per_address : big_map(address, nat)` | `redeem_credits : big_map((nat, address), nat)` com chave `(campaign_id, address)` |
| `campaigns[id].redeems_per_address : big_map(address, nat)` | `redeems : big_map((nat, address), nat)` com chave `(campaign_id, address)` |

O tipo `campaign` passa a ter apenas tipos “normais” (sem lazy storage): `creator`, `burn_token_contract`, `burn_token_ids`, etc., e **sem** `redeem_credits_per_address` nem `redeems_per_address`.

- **Storage do factory:**  
  - `campaigns : big_map(nat, campaign)` (campaign sem big_maps)  
  - `redeem_credits : big_map((nat, address), nat)`  
  - `redeems : big_map((nat, address), nat)`  
  - `next_campaign_id`, `pending_campaigns`, `platform_fee`, `platform_wallet` como já estão.

- **Lógica:** Em todos os sítios que hoje fazem `campaign.redeem_credits_per_address.get(sender)` ou `campaign.redeems_per_address.get(sender)`, passar a usar `redeem_credits.get((campaign_id, sender))` e `redeems.get((campaign_id, sender))`; o mesmo para escritas.

Depois desta refatoração, o contrato deixa de usar nested big_maps e o deploy deve passar (mantendo limites de gás/storage adequados).

## Referências

- [Tezos Stack Exchange: unexpected_lazy_storage](https://tezos.stackexchange.com/questions/4036/originating-a-contract-fails-with-unexpected-lazy-storage-only-when-exception)
- Especificação do factory: [contrato-factory.md](./contrato-factory.md)

---

*Documentação Burn-to-Redeem Tezos · [ctrlshiftOFF](https://github.com/ctrlshiftOFF) · 2026-02-16*
