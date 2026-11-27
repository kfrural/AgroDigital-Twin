# Roadmap

## Visão por versões

| Versão | Objetivo | Principais capacidades | Dependências |
|---|---|---|---|
| MVP | Representação digital útil da propriedade | Cadastro, perímetro, município, classificação ref., sugestões validadas, elementos internos, painel básico | PostGIS, mapa, fontes iniciais, validação geométrica |
| V2 | Monitoramento e inteligência | Histórico de vegetação, clima, relevo, hídrico, alertas, histórico de manejo, relatórios | MVP estável, pipelines, qualidade de dados |
| V3 | Simulação e integração | Balanço hídrico calibrado, simulações, sensores virtuais/reais, modelos produtivos, cenários, integrações externas | V2 validada, dados de campo, governança de modelos |

## Fases da proposta (1-7)

| Fase | Período proposto | Objetivo | Entregas principais | Dependências | Critério de saída |
|---|---:|---|---|---|---|
| 1. Levantamento e especificação | Semanas 1-3 | Definir requisitos e MVP | Requisitos, fluxos, protótipos, arquitetura inicial, plano de validação | Aprovação do conceito | Escopo MVP fechado |
| 2. Fundação geográfica | Semanas 4-7 | Cadastro e representação digital | PostGIS, mapa, perímetro, validação geométrica, API propriedades, cadastro elementos | Fase 1 | Propriedade pode ser cadastrada e editada |
| 3. Integração e interpretação territorial | Semanas 8-11 | Automatizar interpretação | Ingestão Sentinel/bases/MDE, recorte, índices, sugestões, UI de validação | Fase 2, acesso a fontes | Sugestões aparecem com rastreabilidade |
| 4. Perfil produtivo e gestão | Semanas 12-14 | Adaptar ao perfil da propriedade | Classificação territorial, atividades, talhões/pastagens/infra/hídrico, painel inicial | Fases 2-3 | Inventário operacional mínimo funcional |
| 5. Inteligência territorial e ambiental | Semanas 15-18 | Gerar indicadores analíticos | NDVI histórico, relevo, hidrologia, clima, alertas iniciais | Fases 3-4, pipelines | Indicadores e alertas com evidência |
| 6. Validação piloto | Semanas 19-21 / 22-24* | Avaliar em propriedades reais | Testes de campo, usabilidade, desempenho, métricas, relatório | Fases 2-5 | Relatório de validação e go/no-go |
| 7. Evolução | Pós-piloto | Ampliar maturidade | Sensores, simulações avançadas, mobile nativo, integrações, modelos específicos | Piloto validado | Backlog V2/V3 priorizado |

\* A proposta indica 19-21 para integração e 22-24 para piloto; a Fase 6 acima considera a janela de piloto das semanas 22-24 e depende da integração da semana 19-21.

## Marcos sugeridos

| Marco | Janela | Resultado |
|---|---|---|
| M1 - Especificação aprovada | Semana 3 | MVP e arquitetura validados |
| M2 - Fundação geográfica | Semana 7 | Cadastro geográfico funcional |
| M3 - Interpretação inicial | Semana 11 | Sugestões automáticas validadas pelo usuário |
| M4 - Gestão operacional | Semana 14 | Inventário da propriedade completo no MVP |
| M5 - Inteligência inicial | Semana 18 | Indicadores e alertas iniciais |
| M6 - Piloto concluído | Semana 24 | Relatório técnico e decisão de evolução |

## Riscos de cronograma

- Dependência de acesso/qualidade de dados externos.
- Subestimação de esforço geoespacial e validação de campo.
- Equipe reduzida (1 dev) aumenta duração; ver [estimativas](project/estimativas.md).
- IA avançada antes de dados rotulados pode atrasar MVP.

## Pendências de configuração

- Criar a wiki do GitHub ao final da configuração do repositório, com páginas derivadas de [docs/README.md](README.md). A documentação versionada permanece como fonte canônica.
- `Decisão adotada para este scaffold: usar licença MIT para o código versionado.` Motivo: a proposta não define licença de repositório; ver [LICENSE](../LICENSE).

## Referências

- [Estimativas](project/estimativas.md)
- [Kanban](project/kanban.md)
- [Proposta - seções 10, 11, 17](../proposta.md)
