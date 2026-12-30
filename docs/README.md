# Documentação do AgroDigital Twin

Índice navegável da documentação do projeto AgroDigital Twin, baseado na [proposta do projeto](../proposta.md).

## Produto

- [Visão geral](product/visao-geral.md)
- [Escopo do MVP](product/escopo-mvp.md)
- [Personas e perfis](product/personas-e-perfis.md)
- [Fluxos principais](product/fluxos.md)

## Arquitetura

- [Visão arquitetural](architecture/visao-arquitetural.md)
- [Stack tecnológica](architecture/stack-tecnologica.md)
- [Modelo de dados](architecture/modelo-dados.md)
- [API do MVP](architecture/api.md)
- [Segurança e LGPD](architecture/seguranca-lgpd.md)

## Dados

- [Fontes de dados](data/fontes-dados.md)
- [Dicionário de indicadores](data/dicionario-indicadores.md)
- [Qualidade e rastreabilidade](data/qualidade-rastreabilidade.md)

## Operações

- [Instalação local](operations/instalacao.md)
- [Configuração](operations/configuracao.md)
- [Operação local do Airflow](operations/airflow-local.md)
- [Execução local e testes](operations/execucao-e-testes.md)
- [Deploy](operations/deploy.md)
- [Monitoramento](operations/monitoramento.md)
- [Runbook](operations/runbook.md)

## Qualidade

- [Plano de testes](quality/plano-testes.md)
- [Validação científica](quality/validacao-cientifica.md)
- [Critérios de aceite](quality/criterios-aceite.md)
- [Guia de verificação por camada](quality/guia-verificacao.md)

## Decisões arquiteturais

- [ADR 0001 - Web responsiva primeiro](decisions/0001-web-responsiva-primeiro.md)
- [ADR 0002 - PostGIS como núcleo](decisions/0002-postgis-como-nucleo.md)
- [ADR 0003 - IA incremental e validada](decisions/0003-ia-incremental-e-validada.md)
- [ADR 0004 - Branch developer como integração](decisions/0004-branch-developer.md)

## Spec e planos

- [Design doc do MVP](../docs/superpowers/specs/2026-11-27-agrodigital-twin-mvp-design.md)
- [Plano de implementação do MVP](../docs/superpowers/plans/2026-11-27-agrodigital-twin-mvp.md)
- [Plano de monitoramento e clima](../docs/superpowers/plans/2026-11-27-monitoramento-e-clima.md)
- [Plano de simulação e sensores](../docs/superpowers/plans/2026-11-27-simulacao-e-sensores.md)
- [Plano do piloto em Minas Gerais](../docs/superpowers/plans/2026-11-27-piloto-mg.md)
- [Plano da camada 1 — fundação verificável](../docs/superpowers/plans/2026-11-27-camada-1-fundacao-verificavel.md)
- [Design doc de testagem local do Airflow](../docs/superpowers/specs/2026-11-28-airflow-testagem-local-design.md)
- [Plano de testagem local do Airflow](../docs/superpowers/plans/2026-11-28-airflow-testagem-local.md)
- [Design doc de login local do Airflow](../docs/superpowers/specs/2026-11-28-airflow-login-local-design.md)
- [Design doc de busca de localização](../docs/superpowers/specs/2026-11-28-busca-localizacao-design.md)
- [Plano de busca de localização](../docs/superpowers/plans/2026-11-28-busca-localizacao.md)
- [Design doc de gestão de propriedades](../docs/superpowers/specs/2026-11-28-gestao-propriedades-design.md)
- [Plano de gestão de propriedades](../docs/superpowers/plans/2026-11-28-gestao-propriedades.md)
- [Design doc de refazer o frontend do zero](../docs/superpowers/specs/2026-11-28-frontend-do-zero-design.md)
- [Plano de refazer o frontend do zero](../docs/superpowers/plans/2026-11-28-frontend-do-zero.md)
- [Design doc da camada de satélite](../docs/superpowers/specs/2026-11-28-mapa-satelite-design.md)
- [Plano da camada de satélite](../docs/superpowers/plans/2026-11-28-mapa-satelite.md)
- [Design doc da experiência completa](../docs/superpowers/specs/2026-11-29-experiencia-produto-design.md)
- [Plano da experiência completa](../docs/superpowers/plans/2026-11-29-experiencia-produto.md)
- [Design doc de identidade, jornada pública e cadastro](../docs/superpowers/specs/2026-11-30-identidade-e-cadastro-design.md)
- [Plano de identidade, jornada pública e cadastro](../docs/superpowers/plans/2026-11-30-identidade-e-cadastro.md)
- [Design doc de responsividade e acabamento visual](../docs/superpowers/specs/2026-11-30-responsividade-e-acabamento-design.md)
- [Plano de responsividade e acabamento visual](../docs/superpowers/plans/2026-11-30-agd-056-mapa-ancora.md)
- [Design doc do visor de desenho e exportação GeoJSON](../docs/superpowers/specs/2026-12-03-visor-geojson-design.md)
- [Plano do visor de desenho e exportação GeoJSON](../docs/superpowers/plans/2026-12-03-agd-058-visor-geojson.md)
- [Design doc da propriedade orientada a dados](../docs/superpowers/specs/2026-12-04-propriedade-orientada-a-dados-design.md)
- [Plano da propriedade orientada a dados](../docs/superpowers/plans/2026-12-04-agd-059-propriedade-orientada-a-dados.md)
- [Design doc da vitrine do sistema e pré-registro](../docs/superpowers/specs/2026-12-17-vitrine-pre-registro-design.md)
- [Plano da vitrine do sistema e pré-registro](../docs/superpowers/plans/2026-12-17-agd-072-vitrine-pre-registro.md)
- [Plano de refinamento da vitrine e jornada pública](../docs/superpowers/plans/2026-12-18-agd-073-vitrine-jornada-publica.md)
- [Design doc de indicadores espectrais rastreáveis](../docs/superpowers/specs/2026-12-18-agd-012-indicadores-rastreaveis-design.md)
- [Plano de indicadores espectrais rastreáveis](../docs/superpowers/plans/2026-12-18-agd-012-indicadores-rastreaveis.md)
- [Design doc de sugestões territoriais validadas](../docs/superpowers/specs/2026-12-21-agd-015-017-sugestoes-validadas-design.md)
- [Plano de sugestões territoriais validadas](../docs/superpowers/plans/2026-12-21-agd-015-017-sugestoes-validadas.md)
- [Plano de observação, auditoria, risco, RAG e dashboard logado](../docs/superpowers/plans/2026-12-22-agd-074-079-observacao-e-dashboard.md)
- [Design do refinamento visual e de rotas](../docs/superpowers/specs/2026-12-30-visual-routes-improvement-design.md)

## Projeto

- [Roadmap](roadmap.md)
- [Kanban](project/kanban.md)
- [Estimativas](project/estimativas.md)

## Processo

- [Padrões de Git, commit e push](processo/padroes-git.md)
- [README do repositório](../README.md)
- [Licença MIT](../LICENSE)

## Referência

- [Glossário](glossario.md)
- [Contribuindo](contribuindo.md)

## Escopo desta documentação

Esta documentação descreve o produto proposto e o scaffold técnico inicial. Itens não decididos na proposta são marcados explicitamente como `Decisão adotada para este scaffold: ...`, com justificativa curta. A proposta permanece como fonte primária: [proposta.md](../proposta.md).

`Decisão adotada para este scaffold: usar licença MIT para o código versionado.` Motivo: a proposta não define licença de repositório; licenças de fontes de dados externas continuam sendo avaliadas separadamente.

Pendência: criar a wiki do GitHub ao final da configuração do repositório, derivando seu conteúdo desta documentação versionada para evitar divergência.
