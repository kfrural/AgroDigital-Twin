# Critérios de aceite

## Metas numéricas da proposta

Estas metas são objetivos de planejamento/piloto, não resultados já demonstrados.

| ID | Critério | Meta | Como medir | Evidência |
|---|---|---:|---|---|
| CA-01 | Conclusão do cadastro em teste assistido | >= 90% | Usuários que completam fluxo de primeiro acesso até propriedade salva | Relatório de teste de usabilidade |
| CA-02 | Integridade geométrica automática | >= 95% | Geometrias válidas após validação automática/importação/processo definido | Consulta PostGIS `ST_IsValid` + log |
| CA-03 | Sucesso de pipelines programados | >= 95% | Execuções concluídas / execuções programadas em janela acordada | Métricas de orquestrador |
| CA-04 | Consulta simples de dados processados | < 3s p95 | Latência p95 em homolog para endpoints de leitura simples | Dashboard APM/k6 |

## Critérios funcionais do MVP

| ID | Critério | Aceite quando |
|---|---|---|
| CA-MVP-01 | Propriedade cadastrada | Usuário desenha perímetro, sistema calcula área/perímetro e salva |
| CA-MVP-02 | Município identificado | Propriedade possui município/UF por cruzamento espacial |
| CA-MVP-03 | Classificação de referência | Sistema exibe classe territorial e ressalva informativa |
| CA-MVP-04 | Sugestão validável | Sugestão automática tem fonte, data, método e estado de validação |
| CA-MVP-05 | Edição do usuário | Usuário confirma/corrige/rejeita sugestão e altera elemento |
| CA-MVP-06 | Inventário interno | Usuário cadastra talhão/pastagem/instalação/recurso hídrico |
| CA-MVP-07 | Camadas | Usuário ativa/desativa camadas no mapa |
| CA-MVP-08 | Painel básico | Painel mostra resumo consistente com dados cadastrados |

## Critérios de qualidade e segurança

| ID | Critério | Aceite quando |
|---|---|---|
| CA-Q-01 | Rastreabilidade | Indicador/sugestão possui fonte, data e método |
| CA-Q-02 | Autorização | Usuário sem permissão não acessa propriedade de outro tenant |
| CA-Q-03 | Limitação explícita | UI/API não apresenta sugestão como laudo/certificação |
| CA-Q-04 | Observabilidade | Falha de pipeline gera log, métrica e alerta |

## Gatilhos de reprovação

- Métrica de desempenho medida apenas em ambiente local de desenvolvedor.
- Classificação automática apresentada sem opção de correção.
- Dados derivados sem metadados de origem.
- Acesso cruzado entre propriedades sem autorização.

## Referências

- [Plano de testes](plano-testes.md)
- [Monitoramento](../operations/monitoramento.md)
- [Escopo MVP](../product/escopo-mvp.md)
