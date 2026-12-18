# Indicadores espectrais rastreáveis — Design doc

**Status:** implementado  
**Issue âncora:** AGD-012 (com partes de AGD-011, AGD-015 e AGD-017)  
**Data:** 2026-12-18

## Intenção

Fechar o ciclo MVP-08/09/10: transformar o NDVI e o NDWI já calculados pelo pipeline em observações rastreáveis, visíveis no painel de análise da aplicação. Hoje `compute_indicators` grava apenas Parquet; a API e a UI estão prontas, mas ficam vazias até um seed manual.

## Objetivos

- Persistir NDVI e NDWI por propriedade e por talhão com `source_id`, data de observação, método, período e `validation_status`.
- Rejeitar `NaN`, UUID inválido, talhão fora do perímetro e registros sem fonte.
- Tornar a segunda execução do DAG idempotente, sem duplicar indicadores.
- Rotular como simulado todo indicador produzido pelo smoke com dados simulados.
- Manter isolamento por `owner_id` nos endpoints de usuário e NDVI/NDWI como observação, nunca diagnóstico.

## Não objetivos

- Busca STAC real, output COG, vetorização de corpos d'água, classificação de cobertura ou modelos de IA.
- Spark, Sedona, sensores físicos ou mudança no modelo de dados de propriedade.
- Reescrita do painel de análise; a UI existente passa a receber dados.
- Fechar AGD-043/047 nesta entrega; elas vêm depois como quick win.

## Abordagens consideradas

1. **Envio para a API por endpoint interno com token de serviço (recomendada).** Uma única fonte de validação e auditoria, sem exigir que um usuário de serviço seja dono das propriedades. Custo: novo endpoint interno e variável de ambiente de token.
2. **Escrita direta no banco pelo pipeline.** Menos código de transporte, mas duplica regras de domínio e isolamento entre API e DAG.
3. **Exportar Parquet e importar manualmente.** Mais simples, porém não fecha o loop automático e deixa a UI vazia entre execuções.

A opção 2 foi descartada porque o AGENTS.md exige regras de domínio em services, não repetidas em pipelines; a opção 3 foi descartada porque não entrega valor ao usuário final sem intervenção manual.

## Decisões adotadas para este scaffold

- `Decisão adotada para este scaffold: o pipeline envia os registros para a API por um endpoint interno protegido por token de serviço.` Motivo: manter uma única fonte das regras de validação e auditoria sem criar usuário com permissão de dono sobre propriedades de terceiros.
- `Decisão adotada para este scaffold: indicadores automáticos entram com validation_status="pending" e created_by vazio; ações humanas preenchem created_by.` Motivo: rastrear origem sem atribuir autoria a pessoa.
- `Decisão adotada para este scaffold: validation_status não é aceito no corpo de IndicatorCreate nem no endpoint interno.` Motivo: impedir que um cliente marque a própria sugestão como validada; o estado é definido pelo servidor.
- `Decisão adotada para este scaffold: o token da API é INDICATOR_SERVICE_TOKEN e o do pipeline é AGRODIGITAL_SERVICE_TOKEN, com o mesmo valor configurado no ambiente.` Motivo: manter a configuração de cada serviço isolada, sem reutilizar segredo de usuário.
- `Decisão adotada para este scaffold: idempotência pela chave natural (property_id, element_id, code, period_start, source_id).` Motivo: repetição do DAG não deve inflar séries temporais.
- `Decisão adotada para este scaffold: a fonte do smoke é um DataSource rotulado "simulado", com licença e método explícitos.` Motivo: dados simulados precisam ser identificados até na leitura da UI.

## Design

1. **Serviço de domínio** em `apps/api/src/agrodigital/services/indicators.py`: funções puras para converter registros do Parquet em payloads `IndicatorCreate`, validar `NaN`, UUID, presença de fonte e contenção do talhão no polígono da propriedade. A checagem espacial reusa as funções existentes em `services/geometry.py`.
2. **API**: `create_indicator` preenche `created_by` com o usuário autenticado e grava `validation_status="pending"`. Novo endpoint interno `POST /api/v1/internal/indicators` usa o mesmo serviço de domínio, exige token de serviço via cabeçalho `X-Service-Token`, valida propriedade, fonte e geometria dos talhões, e atualiza registros existentes pela chave natural sem duplicar séries.
3. **DAG**: nova task `persist_indicators` após `validate_indicators`, usando `httpx` com timeout e `raise_for_status`; a task é idempotente porque a API resolve a chave natural. Variáveis `AGRODIGITAL_API_URL`, `AGRODIGITAL_SERVICE_TOKEN`, `AGRODIGITAL_INDICATOR_SOURCE_ID`, `INDICATOR_SOURCE_LABEL` e `INDICATOR_OBSERVED_AT` apenas no ambiente; `.env.example` recebe placeholders.
4. **Fixtures**: `create_simulated_inputs.py` gera UUIDs determinísticos para propriedade, fonte e talhões; `make seed-pipeline` semeia esses IDs no banco aplicacional com rótulo simulado; o smoke continua marcado como simulado.
5. **Testes**: contrato de conversão, rejeição de `NaN` e talhão fora do perímetro, idempotência, `validation_status=pending`, preenchimento de `created_by`, isolamento dos endpoints de usuário e recusa de token inválido no endpoint interno.
6. **Documentação**: dicionário de indicadores, operação local do Airflow, configuração, API e plano task-by-task.

## Riscos e limites

- Token de serviço precisa ficar fora do repositório; apenas placeholder no `.env.example`.
- A checagem de contenção usa o polígono cadastrado; geometria inválida continua retornando 422 na API.
- O endpoint interno não substitui o endpoint do usuário e não expõe listagem de propriedades.
- O smoke não prova qualidade científica dos índices; continua sendo demonstração com dados simulados.

## Tamanho

Médio: 3 a 5 dias de trabalho, incluindo testes, documentação e verificações obrigatórias.

## Próximo passo

Com a aprovação deste documento, escrever o plano task-by-task em `docs/superpowers/plans/` e executá-lo. AGD-043/047 ficam para a frente seguinte, conforme a ordem acordada.
