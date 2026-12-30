# Design Doc: Ingestão Real Sentinel-2 + Detecção Água + Classificação Cobertura

**Data:** 2026-12-30  
**Issues:** AGD-011, AGD-013, AGD-014  
**Status:** Aprovado para implementação

---

## 1. Intent e Why

Entregar o **diferencial central da proposta**: interpretação automática do território a partir de imagens Sentinel-2 reais, recortadas pelo perímetro da propriedade, gerando elementos geográficos (água, vegetação, agricultura, pastagem, solo exposto, construções) como sugestões pendentes de validação pelo produtor.

Isso resolve **três issues de uma vez**:
- **AGD-011**: Ingestão real com recorte raster (não só download de bandas)
- **AGD-013**: NDWI + vetorização de corpos d'água → elementos categoria "água"
- **AGD-014**: Classificação de cobertura/uso do solo (Random Forest) → elementos categorizados

---

## 2. Goals / Non-Goals / Anti-Goals

| Goals | Non-Goals | Anti-Goals |
|-------|-----------|------------|
| Recorte real com `rasterio.mask` pela geometria da propriedade | Treino de modelo complexo (Deep Learning) no MVP | Substituir validação humana por automação |
| NDVI/NDWI zonal mean por propriedade/elemento | Ingestão massiva multi-propriedade paralela | Afirmar diagnóstico, produtividade ou regularização |
| Vetorização água (NDWI > threshold → polígonos) | Modelo de cobertura perfeito (usa RF simples) | Dados simulados misturados com reais sem label |
| Classificação cobertura (6 classes) → `TerritoryElement` | Download direto Copernicus (usa Planetary Computer) | Introduzir Spark/Sedona sem necessidade |
| Todas saídas: `source="sentinel2"`, `validation_status="pending_confirmation"` | | |

---

## 3. Constraints

- Geometrias SRID 4326; área/perímetro em UTM
- Isolamento: `owner_id` / `property_id` em todas as queries
- Rastreabilidade: `created_by`, `created_at`, `source_id`, `method`, `confidence`
- Disclaimer em todas as respostas: "indicador de observação, não diagnóstico"
- Testes: unit + integration; `make lint && make typecheck && make test` passam
- Frontend responsivo 360/768/1024/1440; acessível (ARIA, keyboard)

---

## 4. Approaches Considerados

| Approach | Descrição | Trade-offs | Decisão |
|----------|-----------|------------|---------|
| **A: Pipeline real end-to-end** (recomendado) | STAC download → `rasterio.mask` clip → NDVI/NDWI zonal → vetorização água (NDWI > 0.1) + classificação RF (6 classes) → salva `TerritoryElement` | Exige `rasterio` + modelo `.joblib` no container API; mais código inicial | **Escolhido** — entrega os 3 issues, usa código já existente |
| B: Classificação separada | Treina modelo offline → `/land-cover/train` + `/classify` funcionais → integra depois | Precisa dados de treino reais; sem recorte real, treino é sintético | Complementar — modelo RF simples treinado inline na primeira execução |
| C: Dashboard analítico | Conecta pipelines existentes (clima, terreno, NDVI) ao frontend | Não entrega "interpretação automática do território" | Fora do escopo desta onda |

---

## 5. Arquitetura (How)

### 5.1 Backend - Novos/Modificados

| Arquivo | Responsabilidade |
|---------|------------------|
| `services/sentinel_processor.py` (novo) | Orquestra: busca STAC → download bandas → recorte raster → computa índices → vetoriza água → classifica cobertura → persiste elementos |
| `services/land_cover.py` (estende) | `LandCoverClassifier`: treino inline (RF) + predição a partir de arrays recortados; classes fixas 6 |
| `services/geometry.py` (estende) | `vectorize_water_from_ndwi(ndwi_array, transform, crs, threshold=0.1) → list[Polygon]` |
| `routers/sentinel.py` (estende) | `POST /properties/{id}/sentinel/process-and-save` — dispara processamento completo e retorna elementos criados |
| `schemas.py` (estende) | `SentinelProcessRequest`, `SentinelProcessResponse`, `TerritoryElementCreate` (já existe) |
| `models.py` | `TerritoryElement` já suporta: `category`, `geometry`, `attributes` (JSONB com `simulated`, `source`, `confidence`, `cloud_cover_percent`), `validation_status` |

### 5.2 Fluxo de Dados

```
POST /properties/{id}/sentinel/process-and-save
    │
    ├─► SentinelProcessor.process_and_save(property_id, geometry, start_date, end_date)
    │       │
    │       ├─► StacClient.search_sentinel2() → melhor cena (menor cloud_cover)
    │       ├─► download_band() para B02, B03, B04, B08, B11, B12, SCL
    │       ├─► rasterio.mask() com geometria da propriedade → arrays recortados
    │       ├─► indices.ndvi(red, nir) + indices.ndwi(green, nir)
    │       ├─► NDVI zonal mean → salva Indicator (code="NDVI")
    │       ├─► NDWI zonal mean → salva Indicator (code="NDWI")
    │       ├─► vectorize_water_from_ndwi() → polígonos água → TerritoryElement(category="água")
    │       ├─► LandCoverClassifier.predict() → 6 classes → TerritoryElement por classe
    │       └─► Retorna lista de elementos criados com metadados
    │
    └─► Response: { elements_created: [...], scene_id, datetime, cloud_cover, disclaimer }
```

### 5.3 Classes de Cobertura (LandCoverClassifier)

| Código | Nome | Cor | Descrição |
|--------|------|-----|-----------|
| `dense_vegetation` | Vegetação Densa | #1B7A3D | Florestas, matas nativas |
| `grassland` | Pastagem/Campo | #7CB342 | Pastagens naturais/plantadas |
| `cropland` | Agricultura | #F9A825 | Lavouras anuais/perenes |
| `bare_soil` | Solo Exposto | #D4A843 | Áreas sem vegetação |
| `water` | Corpos d'Água | #1565C0 | Lagos, rios, açudes |
| `built_up` | Área Construída | #757575 | Edificações, estradas, silos |

Features de entrada (por pixel): B02, B03, B04, B08, B11, B12, NDVI, NDWI  
Modelo: `RandomForestClassifier(n_estimators=100, max_depth=15, random_state=42)`  
Treino: primeira execução usa amostras sintéticas balanceadas por classe; persiste `.joblib` em `settings.model_dir/land_cover_rf.joblib`

### 5.4 Vetorização de Água

- Input: array NDWI recortado + `affine transform` + CRS
- Threshold: NDWI > 0.1 (ajustável via `settings.ndwi_water_threshold`)
- `rasterio.features.shapes()` → polígonos → filtro área mínima (0.001 ha) → `shapely.union_all()` → simplificação `simplify(0.00001)`
- Cada polígono → `TerritoryElement(category="água", attributes={simulated:false, source:"sentinel2_ndwi", confidence:0.7, cloud_cover_percent:...})`

### 5.5 Frontend (Mínimo)

- Botão "Processar Sentinel-2" na página da propriedade (aba "Análise e relatório" ou "Mapa e desenho")
- Loading state com progresso (busca → download → processamento → salvamento)
- Toast/notification com resumo: "X elementos criados: Y água, Z vegetação, W agricultura..."
- Elementos aparecem no mapa como sugestões (ícone ?) com `validation_status="pending_confirmation"`
- Usuário pode confirmar/corrigir/rejeitar via fluxo existente de sugestões

---

## 6. Testes

| Camada | Testes |
|--------|--------|
| Unit | `test_vectorize_water_from_ndwi.py`, `test_land_cover_classifier.py`, `test_sentinel_processor.py` (mock STAC) |
| Integration | `test_sentinel_process_and_save.py` (cria propriedade, chama endpoint, verifica elementos criados) |
| Frontend | `SentinelProcessButton.test.tsx` (render, loading, success toast) |

---

## 7. Riscos e Mitigação

| Risco | Mitigação |
|-------|-----------|
| `rasterio` não instalado / falha GDAL | Dockerfile API já tem `libgdal-dev`; healthcheck importa `rasterio` |
| Planetary Computer indisponível | Try/except → 502 com mensagem clara; fallback futuro Copernicus |
| Modelo RF ruim (dados sintéticos) | Confiança baixa (0.5-0.6); `validation_status="pending_confirmation"`; usuário valida |
| Recorte falha (geometria inválida) | Validação prévia `is_valid_polygon`; 422 se inválido |
| Muitos elementos criados (performance) | Limite: máx 50 elementos por processamento; agrupa polígonos adjacentes mesma classe |

---

## 8. Rollout

1. Branch `feature/AGD-011-013-014-sentinel-real-ingestion` a partir de `developer`
2. Implementa backend (services + router + schemas + testes)
3. Implementa frontend (botão + hook + toast)
4. `make lint && make typecheck && make test` + integration container
5. PR para `developer` → revisão → merge
6. `gh project item-edit` move AGD-011, 013, 014 para `Concluído`

---

## 9. Referências

- `proposta.md` — Módulo 2 (Interpretação automática), seções 4.2, 6, 8.5
- `docs/decisions/0003-ia-incremental-e-validada.md` — IA incremental, sugestões com confiança
- `docs/architecture/api.md` — Contratos atuais
- `pipelines/geo/indices.py` — `ndvi()`, `ndwi()` puros
- `apps/api/src/agrodigital/services/stac_client.py` — `StacClient`, `SentinelProcessor` (base)
- `apps/api/src/agrodigital/services/land_cover.py` — `LandCoverClassifier` (esqueleto)

---

**Próximo passo:** Aprovação deste design → invocar `writing-plans` para plano task-by-task → implementação.