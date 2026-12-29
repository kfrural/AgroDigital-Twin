# API do MVP

## Convenções

- Base URL: `/api/v1`
- Formato: JSON; geometrias em GeoJSON (RFC 7946) no campo `geometry`.
- Datas: ISO 8601 UTC (`2026-11-27T12:00:00Z`).
- Autenticação: `Authorization: Bearer <jwt>`.
- IDs: UUID.
- Paginação: `limit`/`offset` nas listas implementadas; resposta em array simples.
- Layout de erro implementado: `{"detail": "..."}`; o envelope abaixo é o formato alvo para evolução futura.

Decisão adotada para AGD-051: `GET /properties` responde um array simples de `PropertyRead`, com `limit` (1 a 500, padrão 100) e `offset` (padrão 0), sem envelope `data`/`pagination`. Motivo: manter o contrato já consumido pela UI; a paginação por cursor permanece como evolução futura e não foi implementada nesta issue.

## Erros

Formato alvo (planejado, não implementado nesta issue):

```json
{
  "error": {
    "code": "validation_error",
    "message": "Geometria inválida.",
    "details": [{"field": "geometry", "issue": "self_intersection"}],
    "request_id": "req_01..."
  }
}
```

| HTTP | code | Uso |
|---:|---|---|
| 400 | `validation_error` | Payload, SRID, geometria, campos obrigatórios |
| 401 | `unauthorized` | Token ausente/inválido |
| 403 | `forbidden` | Sem permissão na propriedade/organização |
| 404 | `not_found` | Recurso inexistente ou fora do escopo autorizado |
| 409 | `conflict` | Conflito de versão/sincronização |
| 422 | `unprocessable_entity` | Regra de negócio inválida |
| 429 | `rate_limited` | Limite de requisições |
| 500 | `internal_error` | Falha inesperada |

## Paginação

Implementado em `GET /api/v1/properties`:

```http
GET /api/v1/properties?name=Sítio&municipality=Belo%20Horizonte&state=MG&limit=50&offset=0
```

A resposta é um array simples, ordenado por `created_at` decrescente, sem `data` e sem `pagination`. Cada item segue `PropertyRead`, com `id`, `owner_id`, `name`, `geometry` em GeoJSON, `area_ha`, `perimeter_m`, `municipality`, `state`, `fiscal_module_ha`, `size_class`, `activities`, `geometry_source`, `validation_status`, `created_at` e `inferences`.

O envelope com `data` e `pagination.next_cursor` apresentado nas seções de elementos, indicadores e alertas descreve o contrato alvo do MVP. Esses endpoints não passaram por alteração na AGD-051 e não devem ser lidos como contrato implementado nesta branch.

## Pré-registro

### POST `/prospects`
Registra um possível cliente a partir da landing. É pública: não exige Bearer token, não cria usuário e não emite sessão. Corpo:

```json
{
  "name": "Ana Silva",
  "email": "ana@example.com",
  "phone": "(31) 99999-1234",
  "consent": true
}
```

`name` aceita de 1 a 120 caracteres, `email` é normalizado para minúsculas, `phone` aceita de 10 a 13 dígitos após remover máscara e `consent` precisa ser `true`. `201 Created` devolve `id`, `name`, `email`, `phone`, `consent_at` e `created_at`. `409 Conflict` com `{"detail": "Este e-mail já fez pré-registro."}` para e-mail repetido; `422` para campos inválidos ou consentimento ausente.

## Auth

### POST `/auth/register`
Cria usuário. `name` aceita de 1 a 120 caracteres, `email` precisa ser válido e é normalizado para minúsculas, e `password` aceita de 8 a 128 caracteres.

```json
{
  "name": "Produtor Exemplo",
  "email": "produtor@exemplo.org",
  "password": "minimo-12-caracteres"
}
```

`201 Created`

```json
{
  "id": "uuid",
  "name": "Produtor Exemplo",
  "email": "produtor@exemplo.org",
  "is_active": true,
  "created_at": "2026-11-30T00:00:00Z"
}
```

`409 Conflict` com `{"detail": "Email already registered"}` quando o e-mail já está cadastrado.

### POST `/auth/token`
Autentica usuário com corpo `application/x-www-form-urlencoded` (`username` recebe o e-mail; `password` a senha).

`200 OK`

```json
{ "access_token": "jwt", "token_type": "bearer" }
```

O cliente web envia esse token como `Authorization: Bearer <access_token>` nas chamadas autenticadas e o mantém em `sessionStorage` sob `agrodigital.token`.

### GET `/auth/me`
Retorna usuário autenticado. `200 OK`.

## Propriedades

### POST `/properties`
Cria propriedade com perímetro.

```json
{
  "name": "Sítio Boa Água",
  "geometry": {
    "type": "Polygon",
    "coordinates": [[[-44.1,-19.9],[-44.0,-19.9],[-44.0,-19.8],[-44.1,-19.8],[-44.1,-19.9]]]
  },
  "activities": ["agricultura", "pecuaria"],
  "geometry_source": "user_drawing"
}
```

`201 Created`. A geometria é gravada em SRID 4326; área e perímetro são calculados no backend em projeção métrica UTM antes da conversão para hectares e metros.

```json
{
  "id": "uuid",
  "owner_id": "uuid",
  "name": "Sítio Boa Água",
  "geometry": {"type": "Polygon", "coordinates": [[[-44.1,-19.9],[-44.0,-19.9],[-44.0,-19.8],[-44.1,-19.8],[-44.1,-19.9]]]},
  "area_ha": 42.31,
  "perimeter_m": 2810.4,
  "municipality": "Município",
  "state": "MG",
  "fiscal_module_ha": 20.0,
  "size_class": "pequena",
  "activities": ["agricultura", "pecuaria"],
  "geometry_source": "user_drawing",
  "validation_status": "validated",
  "created_at": "2026-11-27T12:00:00Z",
  "inferences": []
}
```

### GET `/properties`
Lista apenas as propriedades de `owner_id`. Filtros implementados: `name`, `municipality` e `state` (busca parcial case-insensitive para os dois primeiros, UF exata em maiúsculas); `size_class` também é aceito. Paginação por `limit` e `offset`, em array simples.

### GET `/properties/{propertyId}`
Detalhe da propriedade por id, restrito a `owner_id`; fora do escopo autorizado responde `404`.

### PATCH `/properties/{propertyId}`
Atualiza metadados não geométricos (`name`, `municipality`, `state`, `activities`, `geometry_source`, `validation_status`) e preenche `updated_by`.

### PUT `/properties/{propertyId}/geometry`
Atualiza o perímetro com `Polygon` de ao menos três vértices. Recalcula área e perímetro em UTM e a classe quando há módulo fiscal; preserva município, UF e módulo fiscal e não cria novas inferências. Geometria inválida responde `422`.

### DELETE `/properties/{propertyId}`
Exclusão física da propriedade, restrita a `owner_id`; responde `204` sem corpo. A interface pede confirmação explícita antes da chamada.

### POST `/properties/{propertyId}/process`
Carrega o snapshot de terreno da propriedade, gera sugestões rastreáveis (vegetação, corpos d'água, cursos d'água, construções) recortadas ao perímetro e as insere com `validation_status="pending_confirmation"`, `source_id`, `created_by`, `created_at`, `processing_version`, `attributes.suggestion_key` e flags de qualidade. Reprocessar uma cena já decidida (confirmada/corrigida/rejeitada) não sobrescreve a decisão: sugestões pendentes são atualizadas por `suggestion_key` e as decididas permanecem inalteradas. Responde um `ProcessResult` com `created`, `updated`, `skipped` e a lista de elementos. Isolado por `owner_id`; outro proprietário recebe `404`.

## Elementos

Os endpoints de elementos são escopados pela propriedade autenticada. Fora do escopo do `owner_id`, qualquer leitura, edição ou exclusão responde `404`.

### POST `/properties/{propertyId}/elements`
Cria elemento interno. `category`, `name`, `geometry`, `attributes`, `source_id`, `confidence`, `detection_method` e `observed_at` são aceitos. A geometria precisa estar em EPSG:4326 e contida no polígono da propriedade; caso contrário, a API responde `422` com `{"detail": "Element geometry must be inside the property"}`.

```json
{
  "category": "casa",
  "name": "Casa principal",
  "geometry": {"type": "Point", "coordinates": [-43.935, -19.915]},
  "attributes": {},
  "source_id": null,
  "detection_method": "manual"
}
```

`201 Created`. A resposta segue `TerritoryElementRead`, com `id`, `property_id`, `source_id`, `category`, `name`, `geometry`, `attributes`, `confidence`, `detection_method`, `observed_at`, `validation_status`, `validated_by`, `validated_at` e `created_at`.

### GET `/properties/{propertyId}/elements`
Lista os elementos da propriedade em ordem decrescente de `created_at`, em array simples. O frontend filtra as categorias fixas `casa`, `lago`, `lavoura` e `curral` a partir deste contrato.

### GET `/properties/{propertyId}/elements/{elementId}`
Detalhe do elemento, restrito à propriedade e ao proprietário autenticados.

### PATCH `/properties/{propertyId}/elements/{elementId}`
Atualiza `name`, `geometry`, `attributes`, `source_id`, `confidence`, `detection_method` e `observed_at`. `category` e `validation_status` não são alteráveis pelo PATCH: o estado de validação só muda pelo endpoint de validação e responde `422` se `validation_status` for enviado. A geometria enviada passa pela mesma validação de contenção da criação.

### DELETE `/properties/{propertyId}/elements/{elementId}`
Exclusão física do elemento; responde `204` sem corpo. A interface pede confirmação explícita antes da chamada.

### POST `/properties/{propertyId}/elements/{elementId}/validation`
Confirma, corrige ou rejeita uma sugestão automática. Corpo `{"status": "confirmed" | "corrected" | "rejected", "geometry"?, "name"?, "category"?, "attributes"?}`. Somente sugestões em `pending_confirmation` são aceitas; `corrected` exige ao menos um campo alterado, `confirmed` e `rejected` exigem nenhum campo alterado, e sugestões já decididas são rejeitadas. Registra `validated_by` (usuário autenticado) e `validated_at` (UTC). A geometria de correção precisa estar dentro do perímetro da propriedade, senão `422`. Responde o elemento atualizado com `validation_status`. Isolado por `owner_id`; outro proprietário recebe `404`.

## Indicadores

Os endpoints de usuário são escopados pela propriedade autenticada. Fora do escopo do `owner_id`, a leitura e a criação respondem `404`.

### GET `/properties/{propertyId}/indicators`

Implementado: responde um array simples de `IndicatorRead` em ordem decrescente de `computed_at`, sem filtros e sem envelope. Cada item traz `id`, `property_id`, `element_id`, `source_id`, `code`, `value`, `unit`, `period_start`, `period_end`, `method`, `computed_at`, `validation_status` e `created_at`. O envelope `data`/`pagination` e os filtros `type`, `target_type`, `target_id`, `from`, `to` e `cursor` permanecem como contrato alvo, não implementado.

### POST `/properties/{propertyId}/indicators`

Cria indicador a partir do corpo `IndicatorCreate`:

```json
{
  "element_id": "uuid",
  "source_id": "uuid",
  "code": "NDVI",
  "value": 0.72,
  "unit": "ratio",
  "period_start": "2026-11-10T00:00:00Z",
  "method": "NDVI_sentinel2_zonal_mean"
}
```

`201 Created` devolve `IndicatorRead` com `validation_status="pending"`. O servidor preenche `created_by` com o usuário autenticado; `validation_status` não é aceito no corpo da requisição. `element_id` precisa pertencer à propriedade, sob pena de `422`.

### POST `/internal/indicators`

Endpoint interno usado pela DAG `compute_indicators`. Não usa Bearer: exige o cabeçalho `X-Service-Token`, configurado na API como `INDICATOR_SERVICE_TOKEN`. Token ausente ou divergente responde `401`.

```json
{
  "records": [
    {
      "property_id": "33333333-3333-4333-8333-333333333333",
      "element_id": "66666666-6666-4666-8666-666666666661",
      "source_id": "44444444-4444-4444-8444-444444444444",
      "code": "NDVI",
      "value": 0.62,
      "unit": "ratio",
      "observed_at": "2026-01-01T00:00:00+00:00",
      "method": "[simulado] NDVI_sentinel2_zonal_mean"
    }
  ]
}
```

`200 OK` devolve `{"created": 1, "updated": 0}`. A idempotência usa a chave natural `(property_id, element_id, code, period_start, source_id)`: registros repetidos atualizam valor e método, redefinem `validation_status` para `pending` e não duplicam a série. Os indicadores entram como `pending` e sem `created_by`. `422` para `property_id` ou `source_id` desconhecidos, talhão fora do perímetro, `NaN`, `inf`, código fora de `NDVI`/`NDWI` ou valor fora de `[-1, 1]`. O endpoint não expõe listagem de propriedades nem substitui o endpoint de usuário.

### POST `/properties/{propertyId}/indicators/recalculate`
Dispara recálculo assíncrono. `202 Accepted`.

## Alertas

### GET `/properties/{propertyId}/alerts`
Filtros: `status`, `severity`, `type`, `from`, `to`, `limit`, `cursor`.

```json
{
  "data": [
    {
      "id": "uuid",
      "type": "vegetation_drop",
      "severity": "medium",
      "status": "open",
      "element_id": "uuid",
      "observed_at": "2026-11-20T00:00:00Z",
      "confidence": 0.68,
      "what": "Queda persistente de NDVI no talhão",
      "where": {"element_name": "Talhão 2"},
      "evidence": {"indicator": "ndvi_mean", "delta": -0.18},
      "recommended_check": "Inspecionar campo para avaliar manejo, praga ou estresse hídrico."
    }
  ],
  "pagination": {"limit": 20, "next_cursor": null, "has_more": false}
}
```

### PATCH `/alerts/{alertId}`
Atualiza status (`open`, `acknowledged`, `resolved`, `dismissed`) com comentário.

## Observação, auditoria e apoio à decisão

Endpoints autenticados e isolados por `owner_id` / `property_id`. Todas as
respostas são de observação ou apoio, nunca diagnóstico, laudo ou garantia.

- `POST /properties/{propertyId}/ndvi/timeseries`: série temporal observada de NDVI
  com qualidade, cobertura de nuvem e método.
- `GET /properties/{propertyId}/climate/forecast?days=7`: previsão diária de
  referência (Open-Meteo/ECMWF/ICON), com `available`, `source`, `generated_at`
  e `disclaimer`; retorna `available: false` sem inventar dados quando a fonte
  falha.
- `POST /car-audit`, `GET /properties/{propertyId}/car-audit/report`,
  `GET /car-audit/methodology`: divergências observacionais entre CAR declarado,
  inventário validado e sinais espectrais; geometria inválida retorna `422`.
- `GET /properties/{propertyId}/credit-risk`,
  `GET /credit-risk/methodology`: indicador observacional de atenção climática
  e cadastral com fatores, origem, lacunas e confiança.
- `POST /rag/query`, `GET /rag/documents`: recuperação lexical (BM25) sobre
  corpus local versionado com citações e contexto isolado por propriedade.
- `GET /properties/{propertyId}/crop-prediction/predict`,
  `GET /properties/{propertyId}/crop-prediction/model-info`: estimativa por
  talhão somente com modelo treinado e metadados validados; `503` quando não
  há modelo, sem exibir produtividade inventada.
- `GET /dashboard/summary`: KPIs agregados das propriedades do usuário
  autenticado.
- `POST /properties/import`: importa propriedades a partir de GeoJSON ou KML,
  valida polígonos e limites do Brasil, e devolve a primeira propriedade criada.
- `POST /properties/demo`: cria propriedade com elementos, indicadores, alertas e
  terreno explicitamente simulados (`geometry_source="simulado"` e
  `attributes.simulated=true`) para onboarding, sem inventar dados reais.
- `GET /properties/{propertyId}/report?format=geojson|html`: exporta relatório
  observacional com elementos, indicadores, alertas, origens, limitações e
  aviso de não diagnóstico; isolado por `owner_id`. `format=pdf` responde `501`
  com orientação para imprimir o HTML e salvar como PDF.

Decisão adotada para este scaffold: não adicionar biblioteca de PDF binário ao
backend; o relatório HTML é imprimível e o navegador oferece "Salvar como PDF".
Justificativa: evita nova dependência e margem de erro na renderização de
relatórios, mantendo o PDF acessível sem inventar conteúdo.

Decisão adotada para este scaffold: `POST /properties/{propertyId}/ndvi/timeseries`
aceita `include_ndwi` e devolve `ndwi_points` junto à série NDVI existente,
permitindo recorte por `start_date`/`end_date` no frontend sem quebrar o contrato
anterior. Justificativa: reutiliza a mesma base observacional e preserva clientes
que enviam apenas `days`.

## Saúde e operação

Implementado no scaffold:

- `GET /health`: verificação básica do processo, com resposta `{"status":"ok"}`.

Planejado para evolução da operação:

- `GET /health/live`: processo ativo.
- `GET /health/ready`: banco, fila e dependências críticas.
- `GET /metrics`: métricas Prometheus (restrito por rede/auth).

## Referências

- [Modelo de dados](modelo-dados.md)
- [Segurança e LGPD](seguranca-lgpd.md)
- [Critérios de aceite](../quality/criterios-aceite.md)
