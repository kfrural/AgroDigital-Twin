# AgroDigital Twin MVP — Design Doc

**Status:** Aceito para execução (diretriz do usuário de seguir direto para a implementação)
**Data:** 2026-11-27
**Fonte:** `proposta.md` (versão 1.0)

## Intenção

Construir a primeira versão funcional de uma plataforma que transforma um desenho de perímetro feito pelo produtor em uma representação digital utilizável da propriedade rural. O ciclo é `delimitação → interpretação → validação → enriquecimento`, com rastreabilidade de cada informação. O foco é validar o fluxo básico com dados públicos, sem exigir sensores ou modelos de IA complexos.

## Público e problema

Pequenos, médios e grandes produtores, cooperativas e assistência técnica. Hoje as informações territoriais, produtivas e ambientais estão espalhadas em planilhas, anotações e conhecimento operacional. O valor imediato é dar ao produtor uma base geográfica única, com sugestões automáticas que ele pode confirmar ou corrigir, sem exigir cadastro manual completo.

## Goals

- Cadastrar usuário e propriedade; desenhar e editar o perímetro no mapa.
- Calcular área em hectares, perímetro em metros, identificar município e classificar o módulo fiscal de forma informativa.
- Recortar imagens Sentinel-2 e bases públicas pelo perímetro e calcular NDVI/NDWI como indicadores de observação.
- Apresentar sugestões de vegetação, água e construções com origem, data, método, confiança quando aplicável e estado de validação.
- Permitir cadastro manual de talhões, pastagens, infraestrutura e recursos hídricos, com edição e histórico.
- Exibir painel inicial com mapa, área, elementos, atividades, alertas e indicadores climáticos básicos.
- Garantir isolamento por usuário/propriedade e rastreabilidade das fontes.

## Non-goals

- Diagnóstico agronômico, veterinário, ambiental ou de engenharia.
- Substituição de CAR, certificação fundiária ou levantamento topográfico.
- Identificação garantida de cultura específica ou previsão de produtividade.
- Sensores físicos, automação de máquinas ou controle de irrigação.
- Gestão financeira completa e modelos produtivos calibrados.

## Anti-goals

- Apresentar NDVI/NDWI como produtividade ou condição sanitária.
- Apresentar módulo fiscal como enquadramento de agricultor familiar.
- Transformar dado declaratório do CAR em validação jurídica.
- Introduzir Spark, Sedona ou IA complexa antes de validar o fluxo com dados reais.

## Constraints

- Geometria armazenada em SRID 4326; área e perímetro calculados em UTM antes de virar hectares.
- Critérios numéricos de planejamento: 90% de conclusão do cadastro, 95% de geometrias válidas, 95% de pipelines bem-sucedidos, resposta < 3 s em consultas simples já processadas.
- Dados simulados precisam estar rotulados como simulados.
- Comunicação e documentação em português do Brasil; identificadores de código em inglês.
- Sem credenciais ou dados reais de produtores no repositório.
- Ambiente de execução inicial: Docker Compose com PostgreSQL/PostGIS, MinIO e workers locais.

## Abordagens consideradas

1. **Web responsiva + PostGIS + processamento incremental (escolhida).** Entrega um único ambiente para mapa, cadastro e validação; evita duplicar esforço mobile no início e mantém o processamento separado da API. Trade-off: conectividade limitada precisa de cache/sincronização depois.
2. **React Native primeiro.** Aproxima o produto do campo, mas duplica a curva de mapa/formulários e atrasa a validação das regras de domínio; só justificável após o piloto mostrar necessidade.
3. **Spark/Sedona desde o início.** Escala bem volumes grandes, mas adiciona infraestrutura sem necessidade validada e contradiz a recomendação da proposta de começar simples.

## Decisões adotadas

- **Frontend:** React + TypeScript + Vite + MapLibre, responsivo, com rotas para login, lista de propriedades e detalhe da propriedade.
- **Backend:** Python + FastAPI, com regras de domínio em serviços, não em routers.
- **Persistência:** PostgreSQL + PostGIS para geometrias e dados operacionais; MinIO para rasters/arquivos; GeoParquet e COG para dados processados.
- **Processamento:** funções puras em `pipelines/geo` e DAGs Airflow para rotinas periódicas; a API orquestra solicitações sob demanda.
- **Interpretação:** índices espectrais e bases cartográficas primeiro; classificação por modelo só com conjunto de validação e métricas por classe.
- **Auth:** JWT com escopo por usuário e isolamento por propriedade.
- **Rastreabilidade:** toda sugestão e indicador registra `source`, `observed_at`, `method`, `confidence` (quando aplicável) e `validation_status`.

## Arquitetura do MVP

```text
apps/web (React/MapLibre)  ->  apps/api (FastAPI)  ->  PostgreSQL/PostGIS
                                      |                 MinIO (COG/arquivos)
                                      ->  pipelines (Airflow + geo)  ->  indicadores/sugestões
```

Componentes: autenticação, propriedades e geometrias, elementos territoriais, interpretação (recorte + índices), indicadores, alertas, painel. Cada componente tem interface própria e pode evoluir isoladamente.

## Modelo de dados (resumo)

`User`, `Property` (geometry SRID 4326, área, perímetro, município, classificação), `TerritoryElement` (categoria, geometria, atributos, origem, confiança, validação), `Indicator` (tipo, valor, período, método, fonte), `Alert` (evidência, severidade, situação), `DataSource` (nome, licença, metadados). Histórico de alterações por entidade relevante.

## Validação

- Geográfica: topologia, SRID, área de referência conhecida.
- Interpretação: comparar sugestões com interpretação visual/campo; métricas por classe, região e época.
- Indicadores: comparar clima com estações e vegetação com observações; nunca usar métrica global para esconder classe fraca.
- Usabilidade: cadastro assistido, compreensão das sugestões e tempo de conclusão das tarefas.
- Operacional: tempo de processamento por propriedade, taxa de sucesso dos pipelines e custo por propriedade.

## Riscos

Nuvens e resolução do Sentinel-2, falta de dados de campo para calibração, heterogeneidade regional, confusão entre estimativa e medição, exposição de coordenadas privadas e complexidade excessiva de cadastro para pequenos produtores.

## Pendente para o executor

- Definir a lista final de municípios do piloto em Minas Gerais e a fonte oficial dos módulos fiscais a ser versionada.
- Definir a convenção de nomes das camadas no MinIO e a política de retenção de rasters.
- Validar a interface com produtores antes de habilitar notificações automáticas.
