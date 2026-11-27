# ADR 0002 - PostGIS como núcleo geoespacial

- **Status:** Aceita (scaffold)
- **Data:** 2026-11-27
- **Contexto:** O domínio depende de geometrias, validação topológica, cálculo de área/perímetro, interseções, proximidade e histórico. A proposta já sugere PostgreSQL + PostGIS.

## Decisão

Usar PostgreSQL + PostGIS como banco operacional e geoespacial principal. Geometrias canônicas em SRID 4326; cálculos métricos via geografia ou projeção métrica apropriada.

## Alternativas consideradas

| Alternativa | Prós | Contras |
|---|---|---|
| PostGIS | Maduro, SQL espacial, integra bem com backend | Exige cuidado com índices e tuning |
| Banco relacional sem extensão espacial | Simples operacionalmente | Perde capacidade espacial nativa |
| Banco espacial especializado isolado | Foco geoespacial | Mais complexidade de integração transacional |

## Consequências

- Migrations e validações geométricas fazem parte do pipeline.
- Equipe precisa dominar SRID, GIST, validade geométrica e desempenho.
- Cálculos de área/perímetro devem ser testados e rastreáveis.

## Referências

- [Modelo de dados](../architecture/modelo-dados.md)
- [Plano de testes](../quality/plano-testes.md)
