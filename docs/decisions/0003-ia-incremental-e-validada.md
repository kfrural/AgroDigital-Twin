# ADR 0003 - IA incremental e validada

- **Status:** Aceita (scaffold)
- **Data:** 2026-11-27
- **Contexto:** A proposta prevê identificação automática e uso de IA, mas alerta para limitações de resolução, sazonalidade, nuvens e necessidade de validação por classe/região. O MVP não pode depender de modelos complexos não validados.

## Decisão

Usar IA de forma incremental: começar com heurísticas/índices/regras e modelos simples apenas onde houver valor e validação possível. Toda saída automática é sugestão com confiança/método/fonte e requer validação do usuário em fluxos críticos.

## Alternativas consideradas

| Alternativa | Prós | Contras |
|---|---|---|
| IA incremental e validada | Menor risco, rastreabilidade, aprendizado gradual | Menos automação inicial |
| IA avançada no MVP | Potencial diferencial rápido | Alto risco de erro, custo e falta de validação |
| Sem IA/automação | Simplicidade máxima | Perde valor central da proposta |

## Consequências

- Pipeline deve armazenar confiança, método, versão e métricas.
- Modelos só promovidos com avaliação por classe/região/período.
- UI deve comunicar incerteza e permitir correção/rejeição.

## Referências

- [Validação científica](../quality/validacao-cientifica.md)
- [Dicionário de indicadores](../data/dicionario-indicadores.md)
- [Proposta - seções 6, 8.7, 15](../../proposta.md)
