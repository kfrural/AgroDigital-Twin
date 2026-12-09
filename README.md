# AgroDigital-Twin

Plataforma para mapeamento, interpretação e gestão inteligente de propriedades rurais. O projeto transforma a delimitação feita pelo produtor, imagens de satélite, bases cartográficas, dados ambientais, observações climáticas e registros operacionais em uma representação digital útil da propriedade.

> Status atual: scaffold técnico do MVP implementado e documentado. As funcionalidades evoluem por issues `AGD-###` no board [AgroDigital Twin](https://github.com/users/kfrural/projects/13).

## O problema

Informações territoriais e produtivas rurais costumam estar dispersas em anotações, planilhas, documentos, aplicativos isolados e conhecimento tácito. Essa fragmentação dificulta a visão integrada da propriedade, o acompanhamento histórico, a identificação de mudanças e o planejamento de ações.

## Proposta de valor

- **Conhecimento territorial:** entender a distribuição de áreas produtivas, estruturas, recursos naturais e características físicas da propriedade.
- **Organização operacional:** centralizar cultivos, pastagens, instalações, recursos hídricos e histórico de manejo.
- **Inteligência aplicada:** produzir indicadores, alertas e análises comparativas com origem, data, método e estado de validação.

O ciclo central é: `Delimitação → Interpretação → Validação → Enriquecimento → Monitoramento → Análise → Apoio à decisão`.

A maturidade do conceito começa no **modelo digital** e na **sombra digital**. O gêmeo digital completo, com simulação e integração contínua a modelos calibrados, é uma evolução futura condicionada a dados, validação e governança.

## MVP

O MVP busca comprovar que é possível cadastrar uma propriedade, interpretar parte do território e permitir que o produtor construa sua representação digital com elementos automáticos e manuais editáveis.

Inclui:

- cadastro de usuário e propriedade;
- mapa interativo com navegação, zoom e camadas-base;
- delimitação manual do perímetro com edição de vértices;
- cálculo de área em hectares e perímetro a partir de geometria válida;
- identificação do município por cruzamento espacial;
- classificação territorial de referência por módulos fiscais do INCRA, com finalidade informativa;
- seleção de múltiplas atividades produtivas;
- integração inicial com Sentinel-2 e bases geográficas selecionadas, conforme disponibilidade;
- sugestões preliminares de vegetação, água e construções, com origem, método e confiança quando aplicável;
- confirmação, correção, edição ou rejeição manual das sugestões;
- cadastro de talhões, pastagens, instalações e recursos hídricos;
- ativação e desativação de camadas no mapa;
- painel básico com resumo da propriedade, áreas, atividades, recursos e alertas iniciais.

Fora do escopo do MVP: automação física de máquinas ou irrigação, diagnóstico automático de doenças, identificação garantida de culturas específicas, previsão precisa de produtividade, gestão financeira ou veterinária completa, certificação fundiária, regularização ambiental, substituição de CAR ou laudos técnicos, substituição de assistência técnica, integração obrigatória com IoT e processamento distribuído com Spark ou Sedona antes de validação de volume.

## Guardrails do produto

- Sugestões automáticas são apoio à decisão e passam por validação humana.
- NDVI, NDWI e estimativas climáticas são indicadores de observação, não diagnósticos, laudos ou garantias de produtividade.
- A plataforma não substitui levantamento topográfico, certificação fundiária, CAR, laudo técnico nem assistência profissional.
- Dados simulados aparecem identificados como simulados.
- Geometrias são armazenadas em SRID 4326; área e perímetro são calculados em projeção métrica adequada antes da conversão para hectares.
- Toda sugestão registra origem, data, método, confiança quando aplicável e estado de validação.
- Dados reais de produtores, tokens e credenciais não entram no repositório; apenas placeholders em `.env.example`.

## Stack tecnológica

| Área | Tecnologia | Papel |
|---|---|---|
| Frontend | React, TypeScript, Vite | Aplicação web responsiva |
| Mapa | MapLibre GL JS | Visualização e edição cartográfica |
| Backend | Python, FastAPI | API REST, autenticação e orquestração |
| Banco | PostgreSQL 16 + PostGIS 3.4 | Dados operacionais e geoespaciais |
| Geoprocessamento | GeoPandas, Shapely, GDAL, Rasterio, Xarray | Vetor, raster e índices |
| Análises de terreno e hidrologia | GRASS GIS, WhiteboxTools | Declividade, fluxo e microbacias |
| Orquestração | Airflow | Pipelines periódicos de ingestão, clima e indicadores |
| Armazenamento de objetos | MinIO | Rasters, anexos e artefatos compatíveis com S3 |
| Formatos analíticos | COG, GeoParquet, GeoJSON | Intercâmbio e rastreabilidade de dados |
| Infraestrutura | Docker e Docker Compose | Ambiente local e empacotamento |
| Integração contínua | GitHub Actions | Lint, testes e build |

Spark/Sedona, aplicativo móvel nativo, modelos de IA complexos e sensores físicos só entram quando houver necessidade validada e decisão explícita.

## Execução local

Pré-requisitos: Docker Engine 24 ou superior, Docker Compose v2, Git e aproximadamente 8 GB de RAM para executar banco, API, worker e frontend no mesmo host.

```bash
cp .env.example .env
make dev-up
make migrate
```

O guia [Execução local e testes](docs/operations/execucao-e-testes.md) descreve a instalação em venvs separadas para API e Airflow, os testes e a execução fora do Compose.

Acessos padrão:

| Serviço | Endereço local |
|---|---|
| Proxy/nginx | `http://localhost:8080` |
| Frontend direto | `http://localhost:8081` |
| API | `http://localhost:8000/api/v1` |
| Health da API | `http://localhost:8000/health` |
| Airflow | `http://localhost:8082` |
| MinIO API | `http://localhost:9000` |
| MinIO Console | `http://localhost:9001` |
| PostgreSQL/PostGIS | `localhost:5432` |

`API_PORT` e `POSTGRES_PORT` podem ser definidos em `.env` para evitar conflitos locais; o Makefile carrega esse arquivo automaticamente.

Para encerrar: `make dev-down`.

Os valores de `.env.example` são placeholders. Substitua `change-me`, segredos JWT e credenciais antes de qualquer ambiente compartilhado.

## Verificação

Comandos usados para validar o scaffold:

```bash
make lint
make typecheck
make test
docker compose --env-file .env -f infra/docker-compose.yml config -q
npm --prefix apps/web run lint
npm --prefix apps/web run typecheck
npm --prefix apps/web run test -- --run
npm --prefix apps/web run build
```

O build do frontend pode emitir aviso de chunk grande; isso não invalida o build, mas deve ser acompanhado quando o bundle crescer.

## Como contribuir

A branch de integração é `developer`. Nunca commite nem faça push diretamente na `main`.

Para cada issue `AGD-###`, crie uma branch a partir de `developer` usando `feature/AGD-###-slug`, `fix/AGD-###-slug`, `docs/AGD-###-slug` ou `chore/AGD-###-slug`. Abra sempre PR para `developer`; PR para `main` ocorre apenas em releases e somente a partir de `developer`.

Mensagens de commit seguem Conventional Commits no imperativo em português, com `Refs: AGD-###` no rodapé quando houver issue. Exemplo: `feat(geo): calcular area e perimetro do perimeter`.

Antes de abrir PR, rode lint, checagem de tipos e testes. Regras completas em [padrões de Git, commit e push](docs/processo/padroes-git.md). Agentes de IA devem seguir [AGENTS.md](AGENTS.md).

## Planejamento e acompanhamento

- [Board Kanban do GitHub Project](https://github.com/users/kfrural/projects/13)
- [Lista canônica de issues](docs/project/issues.csv)
- [Convenções do Kanban](docs/project/kanban.md)
- [Estimativas](docs/project/estimativas.md)
- [Roadmap](docs/roadmap.md)
- [Design doc do MVP](docs/superpowers/specs/2026-11-27-agrodigital-twin-mvp-design.md)
- [Plano de implementação do MVP](docs/superpowers/plans/2026-11-27-agrodigital-twin-mvp.md)

As colunas do board são `Backlog`, `Pronto`, `Em Andamento`, `Revisão` e `Concluído`. Os campos são `Prioridade`, `Área` e `Fase`. Alterações na lista canônica de issues devem ser refletidas no board com `scripts/setup-github-project.sh`.

## Documentação

A documentação completa está indexada em [docs/README.md](docs/README.md). Pontos de entrada:

- [Visão geral do produto](docs/product/visao-geral.md)
- [Escopo do MVP](docs/product/escopo-mvp.md)
- [Visão arquitetural](docs/architecture/visao-arquitetural.md)
- [Stack tecnológica](docs/architecture/stack-tecnologica.md)
- [Modelo de dados](docs/architecture/modelo-dados.md)
- [Fontes de dados](docs/data/fontes-dados.md)
- [Qualidade e rastreabilidade](docs/data/qualidade-rastreabilidade.md)
- [Instalação local](docs/operations/instalacao.md)
- [Configuração](docs/operations/configuracao.md)
- [Execução local e testes](docs/operations/execucao-e-testes.md)
- [Runbook](docs/operations/runbook.md)
- [Plano de testes](docs/quality/plano-testes.md)
- [Critérios de aceite](docs/quality/criterios-aceite.md)
- [Decisões arquiteturais](docs/decisions/)
- [Glossário](docs/glossario.md)

[proposta.md](proposta.md) permanece como fonte primária do produto.

## Decisões adotadas para este scaffold

- `Decisão adotada para este scaffold: usar React + MapLibre no frontend MVP.` Motivo: a proposta recomenda web responsiva primeiro e MapLibre para cartografia.
- `Decisão adotada para este scaffold: manter PostGIS como núcleo geoespacial e Airflow para agendas periódicas.` Motivo: são requisitos explícitos da proposta e sustentam o modelo de dados e os pipelines.
- `Decisão adotada para este scaffold: autenticação OIDC/JWT com provider configurável.` Motivo: a proposta exige autenticação, mas não fixa provedor de identidade.
- `Decisão adotada para este scaffold: IA incremental e validada, sem modelos complexos no MVP.` Motivo: ainda não há dados rotulados suficientes nem validação por classe e região.
- `Decisão adotada para este scaffold: licença MIT.` Motivo: a proposta não define a licença do código; MIT mantém o scaffold reutilizável e compatível com o caráter aberto da documentação. A licença de cada fonte de dados externa continua sendo avaliada separadamente.
- `Decisão adotada para este scaffold: criar a wiki do GitHub ao final da configuração do repositório.` Motivo: o conteúdo wiki deve derivar da documentação versionada, evitando duplicidade e divergência.

## Pendência de wiki

A wiki do GitHub ainda não foi criada. Ao finalizar a configuração do repositório, publicar nela páginas derivadas de [docs/README.md](docs/README.md), mantendo a documentação versionada como fonte canônica.

## Licença
Distribuído sob a licença MIT. Ver [LICENSE](LICENSE).


<!-- opencode -s ses_de2b086e5ffemeENSdK5pwE1h7


continue acima, continue cada codificação, para eu conseguir chegar a esses resultados, nao pare o que esta fazendo

de tudo o que foi feito, me fale o que ficou faltando
no desenho quero que coloque cores indicando as vegetaçẽos e agua e tudo, quero dados para isso, e no mapa tambem deixe opcao de remover os vertices
quero no desenho mostrando cores do terreno para dar para entender como é o terreno, meio que tentar reproduzir o mapa em desenho com dados, busque dados em todas os lugares e monte isso para mim

faça essas coisas que te pedi -->