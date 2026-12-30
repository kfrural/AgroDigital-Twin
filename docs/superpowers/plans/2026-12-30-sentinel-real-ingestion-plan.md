# Sentinel-2 Real Ingestion + Água + Cobertura Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar ingestão real de cenas Sentinel-2 com recorte raster pela geometria da propriedade, cálculo de NDVI/NDWI zonal, vetorização de corpos d'água (NDWI) e classificação de cobertura/uso do solo (Random Forest), persistindo tudo como `TerritoryElement` com `source="sentinel2"` e `validation_status="pending_confirmation"`.

**Architecture:** Estende `SentinelProcessor` existente para fazer download + recorte (`rasterio.mask`) + índices (`pipelines.geo.indices`) + vetorização água + classificação RF (6 classes) → salva `Indicator` (NDVI/NDWI) e `TerritoryElement` (água, vegetação, agricultura, pastagem, solo exposto, construções). Novo endpoint `POST /properties/{id}/sentinel/process-and-save` orquestra tudo.

**Tech Stack:** FastAPI + SQLAlchemy 2.0 + GeoAlchemy2 + Shapely + Rasterio + NumPy + scikit-learn (RandomForest) + pystac-client + Planetary Computer STAC

**Spec:** `docs/superpowers/specs/2026-12-30-sentinel-real-ingestion-design.md`

## Global Constraints

- Geometrias SRID 4326; área/perímetro calculados em UTM antes de hectares
- Todo registro criado: `created_by`, `created_at`, `source_id`, `validation_status`
- NDVI/NDWI/clima: observação apenas, nunca diagnóstico; disclaimer em todas saídas
- Dados simulados rotulados `simulated: true`, source "simulado"; aqui usa dados reais → `simulated: false`, source "sentinel2"
- Isolamento: todas queries filtram por `owner_id` / `property_id` do usuário autenticado
- Validação geometria: 422 com mensagem clara para geometrias inválidas
- Sem Spark, Sedona, modelos IA complexos, pgvector, LLM externo sem decisão explícita
- Testes: unit + integration; `make lint && make typecheck && make test` deve passar
- Frontend: responsivo 360/768/1024/1440; acessível (ARIA, keyboard); sem overflow horizontal

## Review Focus

1. **Geometria inválida no recorte** — `rasterio.mask` falha silenciosamente ou levanta exceção; endpoint deve retornar 422 com detalhe
2. **Cena Sentinel sem bandas necessárias** — B02/B03/B04/B08/B11/B12 ausentes; retorna 404/502 com mensagem acionável
3. **NDWI todo NaN (nuvem total/área sem água)** — vetorização retorna lista vazia; não cria elementos "água" falsos
4. **Classificador RF não treinado / features shape mismatch** — treino inline na primeira execução; fallback confiança 0.5; validação pending
5. **Muitos polígonos água/cobertura (fragmentação)** — união + simplify + área mínima 0.001 ha antes de persistir

---

### Task 1: Vetorização de Água a partir de NDWI (`services/geometry.py`)

**Files:**
- Modify: `apps/api/src/agrodigital/services/geometry.py` (add `vectorize_water_from_ndwi`)
- Create: `apps/api/tests/test_vectorize_water.py`

**Interfaces:**
- Consumes: `ndwi_array: np.ndarray`, `transform: affine.Affine`, `crs: str`, `threshold: float = 0.1`, `min_area_ha: float = 0.001`
- Produces: `list[Polygon]` (shapely Polygons em CRS 4326)

- [ ] **Step 1: Write failing test**

```python
def test_vectorize_water_from_ndwi_basic():
    from affine import Affine
    import numpy as np
    from agrodigital.services.geometry import vectorize_water_from_ndwi

    # Array 10x10: quadrado central 4x4 com NDWI=0.5 (água), resto -0.1
    arr = np.full((10, 10), -0.1, dtype=np.float64)
    arr[3:7, 3:7] = 0.5
    transform = Affine.translation(-44.0, -20.0) * Affine.scale(0.001, -0.001)
    polys = vectorize_water_from_ndwi(arr, transform, "EPSG:4326", threshold=0.1, min_area_ha=0.001)
    assert len(polys) == 1
    assert polys[0].area > 0  # área em graus²
```

- [ ] **Step 2: Run test to verify it fails**
Run: `docker exec infra-api-1 sh -c "cd /app && PYTHONPATH=src:pipelines python3 -m pytest apps/api/tests/test_vectorize_water.py::test_vectorize_water_from_ndwi_basic -v"`
Expected: FAIL (function not defined)

- [ ] **Step 3: Implement `vectorize_water_from_ndwi` in `services/geometry.py`**
```python
def vectorize_water_from_ndwi(
    ndwi_array: np.ndarray,
    transform: Affine,
    crs: str,
    threshold: float = 0.1,
    min_area_ha: float = 0.001,
) -> list[Polygon]:
    """Vetoriza corpos d'água a partir de array NDWI recortado.
    Retorna lista de Polygons (shapely) no CRS informado.
    """
    # 1. Máscara binária: NDWI > threshold + finitos
    # 2. rasterio.features.shapes() → polígonos
    # 3. Filtro área mínima (converte ha → graus² aproximado no centroid)
    # 4. union_all + simplify(0.00001) para reduzir fragmentação
    # 5. Retorna lista de Polygons válidos
```

- [ ] **Step 4: Run test to verify it passes**
Run: `docker exec infra-api-1 sh -c "cd /app && PYTHONPATH=src:pipelines python3 -m pytest apps/api/tests/test_vectorize_water.py -v"`
Expected: PASS

- [ ] **Step 5: Commit**
```bash
git add apps/api/src/agrodigital/services/geometry.py apps/api/tests/test_vectorize_water.py
git commit -m "feat(geo): adiciona vetorizacao de corpos d'agua a partir de NDWI"
```

---

### Task 2: Classificador de Cobertura do Solo (`services/land_cover.py`)

**Files:**
- Modify: `apps/api/src/agrodigital/services/land_cover.py` (estende `LandCoverClassifier` com treino inline + predição)
- Create: `apps/api/tests/test_land_cover_classifier.py`

**Interfaces:**
- Consumes: `sentinel_data: dict[str, np.ndarray]` (bandas B02,B03,B04,B08,B11,B12 recortadas), `geometry: dict`
- Produces: `dict[str, Any]` com `classes: list[dict]` (cada: `code`, `name`, `polygon`, `confidence`, `area_ha`), `model_path: str`

- [ ] **Step 1: Write failing test**

```python
def test_land_cover_classifier_predict_inline():
    import numpy as np
    from agrodigital.services.land_cover import LandCoverClassifier
    from agrodigital.config import Settings

    settings = Settings()
    clf = LandCoverClassifier(settings)
    # Dados sintéticos 20x20 pixels, 8 bandas
    h, w = 20, 20
    sentinel_data = {
        "B02": np.random.rand(h, w).astype(np.float32) * 0.1,
        "B03": np.random.rand(h, w).astype(np.float32) * 0.15,
        "B04": np.random.rand(h, w).astype(np.float32) * 0.1,
        "B08": np.random.rand(h, w).astype(np.float32) * 0.4,
        "B11": np.random.rand(h, w).astype(np.float32) * 0.2,
        "B12": np.random.rand(h, w).astype(np.float32) * 0.15,
    }
    geometry = {"type": "Polygon", "coordinates": [[[-44, -20], [-43.9, -20], [-43.9, -19.9], [-44, -19.9], [-44, -20]]]}
    result = clf.predict_from_sentinel(sentinel_data=sentinel_data, geometry=geometry)
    assert "classes" in result
    assert isinstance(result["classes"], list)
    assert len(result["classes"]) > 0
    for c in result["classes"]:
        assert c["code"] in {"dense_vegetation", "grassland", "cropland", "bare_soil", "water", "built_up"}
        assert 0 <= c["confidence"] <= 1
```

- [ ] **Step 2: Run test to verify it fails**
Run: `docker exec infra-api-1 sh -c "cd /app && PYTHONPATH=src:pipelines python3 -m pytest apps/api/tests/test_land_cover_classifier.py::test_land_cover_classifier_predict_inline -v"`
Expected: FAIL (method not implemented / model not found)

- [ ] **Step 3: Implement `LandCoverClassifier` com treino inline em `services/land_cover.py`**
```python
class LandCoverClassifier:
    CLASSES = {
        "dense_vegetation": ("Vegetação Densa", "#1B7A3D", "Florestas, matas nativas"),
        "grassland": ("Pastagem/Campo", "#7CB342", "Pastagens naturais/plantadas"),
        "cropland": ("Agricultura", "#F9A825", "Lavouras anuais/perenes"),
        "bare_soil": ("Solo Exposto", "#D4A843", "Áreas sem vegetação"),
        "water": ("Corpos d'Água", "#1565C0", "Lagos, rios, açudes"),
        "built_up": ("Área Construída", "#757575", "Edificações, estradas, silos"),
    }

    def __init__(self, settings: Settings):
        self.settings = settings
        self.model_path = Path(settings.model_dir) / "land_cover_rf.joblib"
        self._model = None

    def _get_or_train_model(self) -> RandomForestClassifier:
        if self._model is not None:
            return self._model
        if self.model_path.exists():
            self._model = joblib.load(self.model_path)
            return self._model
        # Treino inline com dados sintéticos balanceados
        X, y = self._generate_synthetic_training_data()
        self._model = RandomForestClassifier(n_estimators=100, max_depth=15, random_state=42, n_jobs=-1)
        self._model.fit(X, y)
        self.model_path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(self._model, self.model_path)
        return self._model

    def _generate_synthetic_training_data(self) -> tuple[np.ndarray, np.ndarray]:
        # Gera amostras por classe com perfis espectrais característicos
        # Retorna X (n_samples, 8 features), y (n_samples,) com códigos de classe
        ...

    def predict_from_sentinel(self, sentinel_data: dict[str, np.ndarray], geometry: dict) -> dict[str, Any]:
        model = self._get_or_train_model()
        # 1. Stack bandas + NDVI + NDWI → features (H, W, 8)
        # 2. Prediz por pixel → array (H, W) de class_ids
        # 3. Para cada classe presente: rasterio.features.shapes() → polígonos
        # 4. Filtro área mínima, union, simplify
        # 5. Retorna lista de classes com polígonos, confiança (mean proba), área_ha
        ...
```

- [ ] **Step 4: Run test to verify it passes**
Run: `docker exec infra-api-1 sh -c "cd /app && PYTHONPATH=src:pipelines python3 -m pytest apps/api/tests/test_land_cover_classifier.py -v"`
Expected: PASS

- [ ] **Step 5: Commit**
```bash
git add apps/api/src/agrodigital/services/land_cover.py apps/api/tests/test_land_cover_classifier.py
git commit -m "feat(land-cover): classificador RF inline com 6 classes para Sentinel-2"
```

---

### Task 3: Processador Sentinel End-to-End (`services/sentinel_processor.py`)

**Files:**
- Create: `apps/api/src/agrodigital/services/sentinel_processor.py`
- Modify: `apps/api/src/agrodigital/services/__init__.py` (export)
- Create: `apps/api/tests/test_sentinel_processor.py`

**Interfaces:**
- Consumes: `property_id: UUID`, `geometry: dict`, `start_date: datetime`, `end_date: datetime`, `session: Session`, `settings: Settings`, `current_user: User`
- Produces: `dict` com `scene_id`, `datetime`, `cloud_cover`, `elements_created: list[dict]`, `indicators_created: list[dict]`, `disclaimer: str`

- [ ] **Step 1: Write failing test**

```python
def test_sentinel_processor_process_and_save(mocker):
    from uuid import uuid4
    from datetime import datetime, timezone
    from agrodigital.services.sentinel_processor import SentinelProcessor
    from agrodigital.config import Settings

    settings = Settings()
    processor = SentinelProcessor(settings)

    # Mock StacClient.search_sentinel2 → retorna cena fake
    # Mock StacClient.download_band → retorna arquivo tif fake (rasterio memfile)
    # Chama process_and_save
    # Verifica: Indicator NDVI/NDWI criados, TerritoryElement água/cobertura criados
    ...
```

- [ ] **Step 2: Run test to verify it fails**
Run: `docker exec infra-api-1 sh -c "cd /app && PYTHONPATH=src:pipelines python3 -m pytest apps/api/tests/test_sentinel_processor.py::test_sentinel_processor_process_and_save -v"`
Expected: FAIL (class not defined)

- [ ] **Step 3: Implement `SentinelProcessor.process_and_save` em `services/sentinel_processor.py`**
```python
class SentinelProcessor:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.stac_client = StacClient(settings)
        self.land_cover = LandCoverClassifier(settings)

    async def process_and_save(
        self,
        property_id: UUID,
        geometry: dict,
        start_date: datetime,
        end_date: datetime,
        session: Session,
        current_user,
    ) -> dict[str, Any]:
        # 1. Busca melhor cena (menor cloud_cover)
        scenes = await self.stac_client.search_sentinel2(geometry, start_date, end_date, limit=1)
        if not scenes: raise ValueError("Nenhuma cena disponível")
        scene = scenes[0]

        # 2. Download bandas necessárias
        cache_dir = Path(self.settings.model_dir) / "sentinel_cache" / str(property_id) / scene.id
        bands = ["B02", "B03", "B04", "B08", "B11", "B12", "SCL"]
        band_arrays = {}
        for band in bands:
            path = await self.stac_client.download_band(scene, band, str(cache_dir / f"{band}.tif"))
            with rasterio.open(path) as src:
                clipped, transform = mask(src, [geometry], crop=True, nodata=np.nan)
                band_arrays[band] = clipped[0].astype(np.float32)

        # 3. NDVI + NDWI (zonal mean)
        ndvi_arr = ndvi(band_arrays["B04"], band_arrays["B08"])
        ndwi_arr = ndwi(band_arrays["B03"], band_arrays["B08"])
        ndvi_mean = float(np.nanmean(ndvi_arr))
        ndwi_mean = float(np.nanmean(ndwi_arr))

        # 4. Salva Indicators
        source = get_or_create_data_source(session, "Sentinel-2", "satellite", "Copernicus", ...)
        for code, value, arr in [("NDVI", ndvi_mean, ndvi_arr), ("NDWI", ndwi_mean, ndwi_arr)]:
            if not np.isnan(value):
                ind = Indicator(property_id=property_id, source_id=source.id, code=code, value=value,
                                unit="ratio", method=f"{code}_sentinel2_zonal_mean",
                                validation_status="pending", created_by=current_user.id)
                session.add(ind)

        # 5. Vetorização água (NDWI > threshold)
        from agrodigital.services.geometry import vectorize_water_from_ndwi
        water_polys = vectorize_water_from_ndwi(ndwi_arr, transform, "EPSG:4326",
                                                 threshold=self.settings.ndwi_water_threshold)
        water_elements = []
        for poly in water_polys:
            elem = TerritoryElement(property_id=property_id, category="água",
                                    geometry=from_shape(poly, srid=4326),
                                    attributes={"simulated": False, "source": "sentinel2_ndwi",
                                                "confidence": 0.7, "cloud_cover_percent": scene.cloud_cover},
                                    validation_status="pending_confirmation",
                                    created_by=current_user.id)
            session.add(elem)
            water_elements.append(elem)

        # 6. Classificação cobertura
        sentinel_data_for_clf = {b: band_arrays[b] for b in ["B02","B03","B04","B08","B11","B12"]}
        clf_result = self.land_cover.predict_from_sentinel(sentinel_data_for_clf, geometry)
        cover_elements = []
        for cls in clf_result["classes"]:
            elem = TerritoryElement(property_id=property_id, category=cls["code"],
                                    geometry=from_shape(cls["polygon"], srid=4326),
                                    attributes={"simulated": False, "source": "sentinel2_landcover",
                                                "confidence": cls["confidence"],
                                                "cloud_cover_percent": scene.cloud_cover},
                                    validation_status="pending_confirmation",
                                    created_by=current_user.id)
            session.add(elem)
            cover_elements.append(elem)

        session.commit()

        return {
            "scene_id": scene.id,
            "datetime": scene.datetime.isoformat(),
            "cloud_cover": scene.cloud_cover,
            "elements_created": [
                {"id": str(e.id), "category": e.category, "area_ha": float(e.area_ha or 0)}
                for e in water_elements + cover_elements
            ],
            "indicators_created": [{"code": "NDVI", "value": ndvi_mean}, {"code": "NDWI", "value": ndwi_mean}],
            "disclaimer": "Elementos e índices derivados de Sentinel-2; indicadores de observação, não diagnóstico."
        }
```

- [ ] **Step 4: Run test to verify it passes**
Run: `docker exec infra-api-1 sh -c "cd /app && PYTHONPATH=src:pipelines python3 -m pytest apps/api/tests/test_sentinel_processor.py -v"`
Expected: PASS

- [ ] **Step 5: Commit**
```bash
git add apps/api/src/agrodigital/services/sentinel_processor.py apps/api/src/agrodigital/services/__init__.py apps/api/tests/test_sentinel_processor.py
git commit -m "feat(sentinel): processador end-to-end com recorte, indices, agua e cobertura"
```

---

### Task 4: Endpoint `POST /properties/{id}/sentinel/process-and-save` (`routers/sentinel.py`)

**Files:**
- Modify: `apps/api/src/agrodigital/routers/sentinel.py` (add endpoint)
- Modify: `apps/api/src/agrodigital/schemas.py` (add `SentinelProcessRequest`, `SentinelProcessResponse`)
- Create: `apps/api/tests/integration/test_sentinel_process.py`

**Interfaces:**
- Consumes: `SentinelProcessRequest` (opcional `start_date`, `end_date`, `max_cloud_cover`), `property_id`, `session`, `current_user`, `settings`
- Produces: `SentinelProcessResponse` com `elements_created`, `indicators_created`, `disclaimer`

- [ ] **Step 1: Write failing test**

```python
def test_sentinel_process_and_save_endpoint(db_session, owner, property_):
    from fastapi.testclient import TestClient
    from agrodigital.main import app
    from agrodigital.routers.auth import get_current_user
    from agrodigital.db import get_db

    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: owner
    client = TestClient(app)

    response = client.post(
        f"/api/v1/properties/{property_.id}/sentinel/process-and-save",
        json={"start_date": "2026-11-01T00:00:00Z", "end_date": "2026-11-30T00:00:00Z"}
    )
    # Como STAC é externo, mock ou espera 502/404 se não houver cena
    # Teste real de integração usa mock do StacClient
    ...
```

- [ ] **Step 2: Run test to verify it fails**
Run: `docker exec infra-api-1 sh -c "cd /app && PYTHONPATH=src:pipelines python3 -m pytest apps/api/tests/integration/test_sentinel_process.py::test_sentinel_process_and_save_endpoint -v"`
Expected: FAIL (endpoint not implemented)

- [ ] **Step 3: Add schemas em `schemas.py`**
```python
class SentinelProcessRequest(BaseModel):
    start_date: datetime | None = None
    end_date: datetime | None = None
    max_cloud_cover: float | None = Field(default=None, ge=0, le=100)

class SentinelProcessResponse(BaseModel):
    scene_id: str
    datetime: str
    cloud_cover: float
    elements_created: list[dict]
    indicators_created: list[dict]
    disclaimer: str
```

- [ ] **Step 4: Add endpoint em `routers/sentinel.py`**
```python
@router.post(
    "/process-and-save",
    response_model=SentinelProcessResponse,
    status_code=status.HTTP_200_OK,
)
async def process_and_save_sentinel(
    property_id: UUID,
    payload: SentinelProcessRequest,
    session: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    settings=Depends(get_settings),
) -> SentinelProcessResponse:
    property_ = get_owned_property(property_id, session, current_user)
    from geoalchemy2.shape import to_shape
    geom = to_shape(property_.geometry)
    geometry = geom.__geo_interface__

    # Defaults: últimos 30 dias
    end = payload.end_date or datetime.now(timezone.utc)
    start = payload.start_date or (end - timedelta(days=30))

    processor = SentinelProcessor(settings)
    result = await processor.process_and_save(
        property_id=property_.id,
        geometry=geometry,
        start_date=start,
        end_date=end,
        session=session,
        current_user=current_user,
    )
    return SentinelProcessResponse(**result)
```

- [ ] **Step 5: Run test to verify it passes**
Run: `docker exec infra-api-1 sh -c "cd /app && PYTHONPATH=src:pipelines python3 -m pytest apps/api/tests/integration/test_sentinel_process.py -v"`
Expected: PASS

- [ ] **Step 6: Commit**
```bash
git add apps/api/src/agrodigital/routers/sentinel.py apps/api/src/agrodigital/schemas.py apps/api/tests/integration/test_sentinel_process.py
git commit -m "feat(api): endpoint POST /sentinel/process-and-save para ingestao completa"
```

---

### Task 5: Frontend - Botão "Processar Sentinel-2" + Hook + Toast

**Files:**
- Create: `apps/web/src/hooks/useSentinelProcess.ts`
- Create: `apps/web/src/components/SentinelProcessButton.tsx`
- Modify: `apps/web/src/pages/PropertyWorkspacePage.tsx` ou `PropertyDrawingView.tsx` (adiciona botão na aba Análise)
- Create: `apps/web/src/components/SentinelProcessButton.test.tsx`

**Interfaces:**
- Consumes: `propertyId: string`, `apiPost` (lib/api)
- Produces: Botão com loading state, toast de sucesso/erro com resumo

- [ ] **Step 1: Write failing test**

```tsx
it("chama API e mostra toast com resumo", async () => {
  render(<SentinelProcessButton propertyId="p1" />);
  fireEvent.click(screen.getByText("Processar Sentinel-2"));
  await waitFor(() => expect(screen.getByText("Processando...")).toBeInTheDocument());
  // mock apiPost resolve
  await waitFor(() => expect(screen.getByText(/Elementos criados:/)).toBeInTheDocument());
});
```

- [ ] **Step 2: Run test to verify it fails**
Run: `npm --prefix apps/web run test -- --run src/components/SentinelProcessButton.test.tsx`
Expected: FAIL (component not implemented)

- [ ] **Step 3: Implement `useSentinelProcess` hook + `SentinelProcessButton`**
```typescript
// useSentinelProcess.ts
export function useSentinelProcess(propertyId: string) {
  return useMutation({
    mutationFn: (options?: {start_date?: string; end_date?: string}) =>
      apiPost(`/properties/${propertyId}/sentinel/process-and-save`, options),
    onSuccess: (data) => {
      toast.success(`${data.elements_created.length} elementos criados: ${summarize(data.elements_created)}`);
    },
    onError: (err) => toast.error(`Falha ao processar Sentinel-2: ${err.message}`),
  });
}

// SentinelProcessButton.tsx
export function SentinelProcessButton({ propertyId }: { propertyId: string }) {
  const mutate = useSentinelProcess(propertyId);
  return (
    <Button onClick={() => mutate.mutate()} disabled={mutate.isPending}>
      {mutate.isPending ? "Processando..." : "Processar Sentinel-2"}
    </Button>
  );
}
```

- [ ] **Step 4: Add button na página da propriedade (aba Análise)**
```tsx
// PropertyDrawingView.tsx ou PropertyWorkspacePage.tsx
import SentinelProcessButton from "@/components/SentinelProcessButton";
// ... dentro do componente, na seção de análise:
<SentinelProcessButton propertyId={propertyId} />
```

- [ ] **Step 5: Run test to verify it passes**
Run: `npm --prefix apps/web run test -- --run src/components/SentinelProcessButton.test.tsx`
Expected: PASS

- [ ] **Step 6: Commit**
```bash
git add apps/web/src/hooks/useSentinelProcess.ts apps/web/src/components/SentinelProcessButton.tsx apps/web/src/components/SentinelProcessButton.test.tsx apps/web/src/pages/PropertyDrawingView.tsx
git commit -m "feat(web): botao Processar Sentinel-2 com hook e toast de resumo"
```

---

### Task 6: Configuração `ndwi_water_threshold` + Dockerfile `rasterio` check

**Files:**
- Modify: `apps/api/src/agrodigital/config.py` (add `ndwi_water_threshold`)
- Modify: `infra/api/Dockerfile` (verify `rasterio` import works)
- Modify: `apps/api/src/agrodigital/main.py` (healthcheck importa `rasterio`)

- [ ] **Step 1: Add setting em `config.py`**
```python
class Settings(BaseSettings):
    ...
    ndwi_water_threshold: float = Field(default=0.1, ge=0, le=1, description="Threshold NDWI para vetorização de água")
```

- [ ] **Step 2: Verify Dockerfile tem GDAL/rasterio** (já tem `libgdal-dev` + `rasterio` no pyproject.toml)
- [ ] **Step 3: Healthcheck importa rasterio**
```python
# Em main.py lifespan ou healthcheck
try:
    import rasterio
    RASTERIO_AVAILABLE = True
except ImportError:
    RASTERIO_AVAILABLE = False
```

- [ ] **Step 4: Test build e healthcheck**
Run: `docker compose --env-file .env -f infra/docker-compose.yml up -d --build api && docker compose --env-file .env -f infra/docker-compose.yml exec api python -c "import rasterio; print('rasterio ok')"`

- [ ] **Step 5: Commit**
```bash
git add apps/api/src/agrodigital/config.py apps/api/src/agrodigital/main.py
git commit -m "chore: adiciona ndwi_water_threshold e verifica rasterio no healthcheck"
```

---

### Task 7: Testes de Integração Completos + Verificação Geral

**Files:**
- (Já criados nas tasks anteriores)

- [ ] **Step 1: Rodar suíte completa**
```bash
make lint && make typecheck && make test
docker compose --env-file .env -f infra/docker-compose.yml exec -T api sh -c "cd /app && PYTHONPATH=src:pipelines python3 -m pytest -q -m integration"
npm --prefix apps/web run lint && npm --prefix apps/web run typecheck && npm --prefix apps/web run test -- --run && npm --prefix apps/web run build
```

- [ ] **Step 2: Playwright fluxo completo**
```bash
python3 /tmp/opencode/ui_flows.py  # verifica se botão aparece, processa, elementos aparecem no mapa
```

- [ ] **Step 3: Commit final**
```bash
git add -A
git commit -m "feat: AGD-011/013/014 - Sentinel-2 real ingestion + agua + cobertura solo"
git push origin developer
```

- [ ] **Step 4: Mover cards no Project 13**
```bash
gh project item-edit 13 --owner @me --url https://github.com/kfrural/AgroDigital-Twin/issues/11 --field Status --value "Concluído"
gh project item-edit 13 --owner @me --url https://github.com/kfrural/AgroDigital-Twin/issues/13 --field Status --value "Concluído"
gh project item-edit 13 --owner @me --url https://github.com/kfrural/AgroDigital-Twin/issues/14 --field Status --value "Concluído"
```

---

## Summary

Este plano implementa **3 issues (AGD-011, 013, 014)** em **7 tasks** sequenciais, cada uma com teste próprio e commit independente. A Task 3 (`SentinelProcessor`) é o coração que conecta tudo; Tasks 1-2 preparam utilitários; Task 4 expõe API; Task 5 expõe UI; Task 6 garante config/runtime; Task 7 valida tudo.

**Recomendação de execução:** **Native** (eu implemento tudo nesta sessão) — as tasks são fortemente acopladas (Task 3 usa 1 e 2; Task 4 usa 3; Task 5 usa 4), então revisão independente por task traria overhead de contexto sem ganho real. Um reviewer final no branch completo é mais eficiente.