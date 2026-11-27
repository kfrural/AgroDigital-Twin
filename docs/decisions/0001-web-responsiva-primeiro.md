# ADR 0001 - Web responsiva primeiro

- **Status:** Aceita (scaffold)
- **Data:** 2026-11-27
- **Contexto:** A proposta recomenda iniciar com aplicação web responsiva e considerar app móvel nativo após validação. O MVP precisa validar cadastro geográfico, interpretação inicial e painel básico com menor custo de entrega.

## Decisão

Adotar web responsiva como interface principal do MVP, usando React e MapLibre. Aplicativo móvel nativo fica fora do MVP e será avaliado após piloto.

## Alternativas consideradas

| Alternativa | Prós | Contras |
|---|---|---|
| Web responsiva primeiro | Um código-base, entrega rápida, fácil iteração | UX móvel pode ser inferior em casos específicos |
| Mobile nativo primeiro | Melhor integração com device | Custo maior, duplicação, atraso no MVP |
| Web + mobile nativo no MVP | Cobertura ampla | Escopo e complexidade altos para validação inicial |

## Consequências

- Priorizar UX mobile no browser (touch, mapas, formulários curtos).
- Avaliar offline/sincronização com cuidado, pois browser tem limites.
- Reavaliar nativo se piloto mostrar necessidade de campo/offline avançado.

## Referências

- [Proposta - seção 8.1 e 23](../../proposta.md)
- [Escopo MVP](../product/escopo-mvp.md)
