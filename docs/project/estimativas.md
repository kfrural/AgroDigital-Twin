# Estimativas

## Premissas

- Estimativas são de planejamento, não compromisso de entrega.
- Baseadas na proposta: ~24 semanas com capacidade contínua; ajuste necessário para equipe reduzida.
- MVP inclui apenas escopo definido em [Escopo do MVP](../product/escopo-mvp.md).
- Horas úteis consideradas: 30 h/semana por desenvolvedor (buffer para reuniões, bugs, pesquisa).

Decisão adotada para este scaffold: usar estimativa por faixas (otimista/provável/pessimista) e reservar 20% de buffer técnico, porque há incertezas de dados externos, geoprocessamento e validação de campo.

## Estimativa por fase

| Fase | 1 dev (semanas) | Equipe 3 pessoas (semanas) | Dependências |
|---|---:|---:|---|
| 1. Levantamento e especificação | 3-4 | 2-3 | Acesso a stakeholders |
| 2. Fundação geográfica | 6-8 | 3-4 | PostGIS, mapa, UX |
| 3. Integração e interpretação territorial | 7-10 | 4-6 | Sentinel/bases/MDE, pipeline |
| 4. Perfil produtivo e gestão | 4-6 | 2-3 | Modelo de dados e UI |
| 5. Inteligência territorial e ambiental | 6-9 | 3-5 | Pipelines e indicadores |
| 6. Validação piloto | 4-6 | 3-4 | Propriedades reais, campo |
| 7. Evolução (planejamento inicial) | contínuo | contínuo | Resultado do piloto |
| **Total MVP+piloto (fases 1-6)** | **30-43** | **17-25** | - |

## Equipe de 3 pessoas (perfil sugerido)

| Papel | Foco | Alocação |
|---|---|---|
| Eng. Software full-stack | Frontend, API, auth, CI | 100% |
| Eng. Dados/Geoprocessamento | PostGIS, pipelines, raster/vetor | 100% |
| Produto/QA/Domínio (parcial ou full) | Requisitos, testes, validação campo | 50-100% |

## Custos de incerteza

| Risco | Impacto na estimativa | Mitigação |
|---|---|---|
| Qualidade/nuvens Sentinel | +1-3 semanas | Composição temporal, fallback |
| Dados municipais/módulos fiscais inconsistentes | +0.5-1 semana | Seed validado e testes de integração |
| Complexidade de edição de mapa | +1-2 semanas | UX simples, componentes maduros |
| Ausência de dados de campo | +2-4 semanas | Pilotar com propriedade parceira cedo |
| Escopo inflado | +4+ semanas | Congelar MVP-01..13 |

## Capacidade recomendada

- **1 dev:** viável para MVP técnico, mas piloto e validação científica serão limitados; priorizar web responsiva, PostGIS, cadastro e 1-2 indicadores.
- **3 pessoas:** viável para MVP + piloto inicial em ~24 semanas com disciplina de escopo.

## Referências

- [Roadmap](../roadmap.md)
- [Kanban](kanban.md)
- [Critérios de aceite](../quality/criterios-aceite.md)
