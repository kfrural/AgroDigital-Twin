# Kanban do projeto

## Colunas

| Coluna | Propósito | Critério de entrada | Critério de saída |
|---|---|---|---|
| Backlog | Ideias e demandas ainda não priorizadas | Item descrito | Priorizado e entendido |
| Pronto | Pronto para desenvolvimento | Critério de aceite, dependências e estimativa definidos | Puxado por alguém com capacidade |
| Em Andamento | Implementação ativa | Dono atribuído, WIP disponível | PR/entrega pronta para revisão |
| Revisão | Validação técnica/funcional | Código/docs/testes anexados | Aprovado ou retorna com ajustes |
| Concluído | Entregue e aceito | Critérios atendidos e evidência registrada | Arquivado no marco/release |

## Convenções de card

| Campo | Obrigatório | Exemplo |
|---|:---:|---|
| ID | Sim | `MVP-03` |
| Título | Sim | `Desenhar perímetro da propriedade` |
| Tipo | Sim | feature, bug, doc, data, infra |
| Descrição | Sim | Contexto e objetivo |
| Critério de aceite | Sim | Lista verificável |
| Dependências | Sim | `MVP-02`, fonte IBGE |
| Estimativa | Sim | S/M/L ou semanas |
| Dono | Em andamento | pessoa/time |
| Evidência | Revisão/Concluído | PR, teste, screenshot, query |

## WIP

Decisão adotada para este scaffold: limite WIP por pessoa = 2 itens em `Em Andamento` e 2 em `Revisão`, porque a proposta prevê equipe pequena e risco de multitarefa.

| Coluna | WIP sugerido (1 dev) | WIP sugerido (3 pessoas) |
|---|---:|---:|
| Em Andamento | 2 | 6 |
| Revisão | 2 | 6 |

## Definição de Pronto (DoR)

Item só entra em `Pronto` quando:

- Problema e valor estão claros.
- Critério de aceite é testável.
- Dependências externas identificadas.
- Impacto em dados/LGPD/segurança avaliado.
- Estimativa registrada.

## Definição de Concluído (DoD)

Item só vai para `Concluído` quando:

- Implementação/documentação entregue.
- Testes aplicáveis executados ou limitação registrada.
- Rastreabilidade/dados de origem atualizados (se aplicável).
- Revisão aprovada em PR, ou commit direto em `developer` explicitamente autorizado com verificações passando.
- Evidência anexada ao card.

## Milestones

| Milestone | Escopo | Saída esperada |
|---|---|---|
| M1 - Especificação | Requisitos, arquitetura, protótipo, backlog MVP | MVP fechado |
| M2 - Fundação geográfica | Mapa, PostGIS, perímetro, cadastro | Cadastro geográfico funcional |
| M3 - Interpretação inicial | Ingestão, sugestões, validação | Sugestões rastreáveis |
| M4 - Gestão operacional | Elementos internos, perfil produtivo, painel | Inventário MVP |
| M5 - Inteligência inicial | Indicadores, clima, alertas básicos | Monitoramento inicial |
| M6 - Piloto | Testes reais, métricas, relatório | Go/no-go para V2 |

## Estado atual do board

Situação real conferida em 29/11/2026 via `gh project item-list 13 --owner @me --limit 100 --format json`, com `gh` autenticado. Total de 53 itens.

| Backlog | Pronto | Em Andamento | Revisão | Concluído |
|---|---|---|---|---|
| AGD-010, AGD-014, AGD-021, AGD-022, AGD-024 a AGD-030, AGD-035, AGD-036, AGD-041, AGD-042 | - | AGD-001 a AGD-007, AGD-011 a AGD-013, AGD-018 a AGD-020, AGD-023 | - | AGD-008, AGD-009, AGD-015, AGD-016, AGD-017, AGD-031 a AGD-034, AGD-037 a AGD-040, AGD-043, AGD-047 a AGD-053 |

`AGD-050` (issue #50) foi integrada ao PR #51 após a reconstrução da AGD-053: o controle de ruas e satélite preserva geometria, marcadores e busca sem recriar o mapa. `AGD-051` (issue #52) foi mesclada pelo PR #53 e está em `Concluído`; a documentação e as verificações finais são registradas em `docs/operations/execucao-e-testes.md`. `AGD-052` (issue #54) foi mesclada pelo PR #58 em `developer`; a sessão do Airflow local é preservada entre restarts e o card está em `Concluído`. `AGD-053` (issue #55) foi mesclada pelo PR #56 em `developer`; a issue foi fechada e o card está em `Concluído`. A documentação da reconstrução está em `apps/web/README.md`, `docs/operations/configuracao.md` e `docs/operations/execucao-e-testes.md`.

`AGD-033` foi movido para `Concluído` após as correções da revisão final com verificações passando. `AGD-015`, `AGD-016` e `AGD-017` foram concluídas com sugestões territoriais rastreáveis, recorte ao perímetro, validação controlada com autor e data, revisão e correção no mapa, e interações do workspace. `AGD-043` e `AGD-047` foram concluídas com a inicialização local do Compose/Airflow e o login local da UI do Airflow. `AGD-044` foi concluído com o guia de execução local e venvs isoladas. `AGD-045` foi concluído com webserver do Airflow exposto em `8082` e healthcheck HTTP. `AGD-046` foi concluído com gerador de insumos simulados e `make airflow-smoke` executando as três DAGs sem erro. `AGD-047` foi concluído com login obrigatório na UI do Airflow, usuário criado no init quando ausente e senha mantida apenas no `.env` local. `AGD-048` foi concluído com Vite e CORS migrados para `localhost:3002`. `AGD-049` foi concluído com busca de localização integrada ao mapa, submissão explícita e limite de requisições.

## Referências

- [Roadmap](../roadmap.md)
- [Estimativas](estimativas.md)
- [Critérios de aceite](../quality/criterios-aceite.md)
