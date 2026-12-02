# Modelo de dados

## Princípios

- Propriedade é a raiz de isolamento dos dados.
- Geometrias e indicadores devem ter origem, data e método rastreáveis.
- Histórico de alteração é obrigatório para entidades críticas.
- Cálculos métricos não devem ser feitos diretamente em graus sem tratamento.

## SRIDs e cálculos

| Uso | SRID / abordagem | Regra |
|---|---:|---|
| Armazenamento geográfico | 4326 | Geometrias em WGS84 para interoperabilidade |
| Visualização web | 3857 | Projeção de mapa, quando necessário no cliente/tile |
| Área/perímetro | Geografia PostGIS ou reprojeção métrica | Usar `ST_Area(geom::geography)` ou UTM local; reportar hectares/m |
| Interseções administrativas | 4326 com geometria válida | Validar com `ST_IsValid`/`ST_MakeValid` controlado |

Decisão adotada para este scaffold: armazenar geometria canônica em `geom_4326` e manter coluna gerada/derivada métrica conforme necessidade, porque simplifica API e evita erros de cálculo.

## Entidades conceituais

| Entidade | Campos principais | Observações |
|---|---|---|
| users | id, nome, email, status, created_at | Credenciais podem ficar em IdP externo |
| organizations | id, nome, tipo | Cooperativa, consultoria, fazenda |
| memberships | user_id, organization_id, role | RBAC por organização |
| properties | id, org_id, nome, geom_4326, area_ha, perimeter_m, municipio_ibge, uf, classification_ref | Raiz operacional |
| property_activities | property_id, activity_code | Múltiplas atividades |
| territorial_elements | id, property_id, category, subtype, geom_4326, source_type, confidence, validation_status | Sugestões e elementos confirmados |
| productive_areas | id, property_id, element_id, activity_type, culture_or_pasture, attrs_json | Talhões/pastagens |
| infrastructures | id, property_id, element_id, infra_type, capacity, attrs_json | Galpões, silos etc. |
| water_resources | id, property_id, element_id, water_type, attrs_json | Nascentes, açudes etc. |
| observations | id, element_id/property_id, observed_at, metric, value, unit, source_id, actor_id | Série temporal operacional |
| indicators | id, target_type, target_id, indicator_type, value, unit, period_start, period_end, method, source_id | NDVI, precipitação etc. |
| alerts | id, property_id, element_id, alert_type, severity, status, evidence_json, confidence, observed_at | Rastreável e acionável |
| data_sources | id, name, type, license, acquired_at, version, metadata_json | Procedência |
| audit_log | id, actor_id, entity_type, entity_id, action, before_json, after_json, created_at | Histórico de alterações |

## Tabelas PostGIS sugeridas

```sql
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE properties (
  id UUID PRIMARY KEY,
  organization_id UUID NOT NULL,
  name TEXT NOT NULL,
  geom_4326 geometry(MultiPolygon, 4326) NOT NULL,
  area_ha NUMERIC(14,4) GENERATED ALWAYS AS (
    ST_Area(geom_4326::geography) / 10000.0
  ) STORED,
  perimeter_m NUMERIC(14,2) GENERATED ALWAYS AS (
    ST_Perimeter(geom_4326::geography)
  ) STORED,
  municipality_ibge_code TEXT,
  municipality_name TEXT,
  uf CHAR(2),
  fiscal_module_ref NUMERIC(10,2),
  territorial_class_ref TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT properties_geom_valid CHECK (ST_IsValid(geom_4326))
);

CREATE INDEX properties_geom_gix ON properties USING GIST (geom_4326);
CREATE INDEX properties_org_idx ON properties (organization_id);

CREATE TABLE territorial_elements (
  id UUID PRIMARY KEY,
  property_id UUID NOT NULL REFERENCES properties(id),
  category TEXT NOT NULL,
  subtype TEXT,
  geom_4326 geometry(Geometry, 4326) NOT NULL,
  source_type TEXT NOT NULL, -- user | satellite | cartographic_base | model | import
  source_id UUID,
  method TEXT,
  confidence NUMERIC(5,4),
  validation_status TEXT NOT NULL DEFAULT 'pending_confirmation',
  observed_at TIMESTAMPTZ,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT territorial_elements_geom_valid CHECK (ST_IsValid(geom_4326)),
  CONSTRAINT territorial_elements_confidence_chk CHECK (
    confidence IS NULL OR (confidence >= 0 AND confidence <= 1)
  )
);

CREATE INDEX territorial_elements_geom_gix ON territorial_elements USING GIST (geom_4326);
CREATE INDEX territorial_elements_property_idx ON territorial_elements (property_id);
```

## Histórico e rastreabilidade

| Necessidade | Mecanismo |
|---|---|
| Quem alterou geometria/atributo | `audit_log` com before/after |
| Origem de dado externo | `data_sources` + `source_id` em elementos/indicadores |
| Versão de processamento | `indicators.method`, `indicators.processing_version` (scaffold) |
| Validação do usuário | `validation_status`, `validated_by`, `validated_at` |
| Exclusão lógica | `deleted_at` em entidades operacionais (scaffold) |

Decisão adotada para este scaffold: usar `audit_log` append-only e exclusão lógica para entidades de negócio, porque facilita auditoria e recuperação sem perder histórico.

## Regras de qualidade geométrica

- Rejeitar geometria vazia, auto-interseção inválida ou SRID incorreto.
- Normalizar orientação de anéis e fechar polígonos.
- Usar `ST_MakeValid` apenas em fluxo controlado, registrando transformação.
- Impedir sobreposição indevida entre propriedade e elementos quando regra de negócio exigir.

## Referências

- [API](api.md)
- [Qualidade e rastreabilidade](../data/qualidade-rastreabilidade.md)
- [ADR 0002](../decisions/0002-postgis-como-nucleo.md)
