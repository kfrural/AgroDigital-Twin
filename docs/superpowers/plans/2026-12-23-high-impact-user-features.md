# High-Impact User Features Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement high-impact user-facing features: GeoJSON/KML import, enhanced time series visualization, property boundary editing, improved onboarding with simulated demo data, and exportable reports.

**Architecture:** Add GeoJSON/KML import endpoints to properties router with proper validation. Extend frontend with import dialog, enhanced chart components (zoom, date range selector), editable map drawing mode, demo data loader, and report generation. All new endpoints follow existing patterns (router → service → model/schema, isolation by owner_id, observability disclaimers).

**Tech Stack:** FastAPI + SQLAlchemy 2.0 + GeoAlchemy2 + Shapely (backend); React + TypeScript + MapLibre + Recharts/Chart.js (frontend); shapely for geometry parsing.

**Spec:** `proposta.md` (product proposal), `docs/architecture/api.md` (API contracts), `docs/decisions/` (ADRs)

## Global Constraints

- All geometries SRID 4326; area/perimeter calculated in UTM before hectares
- Every created record: `created_by`, `created_at`, `source_id`, `validation_status`
- NDVI/NDWI/climate: observation only, never diagnosis; disclaimer on all outputs
- Simulated data explicitly labeled `simulated: true`, source "simulado"
- Isolation: all queries filter by `owner_id` / `property_id` of authenticated user
- Geometry validation: 422 with clear message for invalid geometries
- No external LLM, no pgvector, no Spark/Sedona without explicit decision
- Tests: unit + integration; `make lint && make typecheck && make test` must pass
- Frontend: responsive 360/768/1024/1440; accessible (ARIA, keyboard); no overflow

## Review Focus

1. **Invalid GeoJSON/KML upload** — returns 422 with specific error (not 500)
2. **Imported geometry outside Brazil/valid CRS** — rejects with clear message
3. **Time series with no data / all cloud** — shows empty state with guidance, not error
3. **Demo data mixed with real data** — every item has `simulated: true` flag and source "simulado"
4. **Report generation without data** — returns structured empty response with disclaimer
5. **Concurrent edit of property geometry** — last-write-wins with audit trail

---

### Task 1: GeoJSON/KML Import Backend Endpoint

**Files:**
- Create: `apps/api/src/agrodigital/services/geo_import.py`
- Modify: `apps/api/src/agrodigital/routers/properties.py` (add import endpoint)
- Create: `apps/api/tests/integration/test_geo_import.py`
- Modify: `apps/api/src/agrodigital/schemas.py` (add import schemas)

**Interfaces:**
- Consumes: `PropertyCreate` schema, `validate_polygon` from `geometry.py`, `get_current_user`
- Produces: `POST /properties/import` endpoint returning `PropertyRead`

- [x] **Step 1: Write failing test for GeoJSON import**

```python
def test_import_geojson_polygon(db_session, owner):
    client = TestClient(app)
    geojson = {
        "type": "FeatureCollection",
        "features": [{
            "type": "Feature",
            "geometry": {"type": "Polygon", "coordinates": [[[-44, -20], [-43.9, -20], [-43.9, -19.9], [-44, -19.9], [-44, -20]]]},
            "properties": {"name": "Imported Farm"}
        }]
    }
    response = client.post("/api/v1/properties/import", json={"geojson": geojson, "name": "Test Farm"}, headers=auth_headers)
    assert response.status_code == 201
    assert response.json()["name"] == "Test Farm"
```

- [x] **Step 2: Run test to verify it fails**

Run: `docker exec infra-api-1 sh -c "cd /app && PYTHONPATH=src:pipelines python3 -m pytest tests/integration/test_geo_import.py::test_import_geojson_polygon -v"`
Expected: FAIL (endpoint not implemented)

- [x] **Step 3: Implement `GeoImportService` in `apps/api/src/agrodigital/services/geo_import.py`**

```python
def parse_geojson(geojson: dict) -> list[Polygon]:
    """Extract valid Polygon/MultiPolygon geometries from GeoJSON FeatureCollection."""
    # Handle FeatureCollection, Feature, Geometry
    # Validate with shapely, return list of Polygons

def parse_kml(kml_content: str) -> list[Polygon]:
    """Extract Polygon geometries from KML using lxml/fastkml."""
    # Parse KML, extract Placemark geometries, return list of Polygons

def validate_imported_geometry(polygon: Polygon) -> Polygon:
    """Validate polygon: SRID 4326, no self-intersections, reasonable bounds."""
    # Check bounds roughly within Brazil, area > 0, valid geometry
    return polygon
```

- [x] **Step 4: Add import endpoint to `properties.py` router**

```python
@router.post("/import", response_model=PropertyRead, status_code=status.HTTP_201_CREATED)
def import_property(
    payload: PropertyImportRequest,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PropertyRead:
    # Parse GeoJSON or KML
    # Validate each polygon
    # Create property (or multiple) with geometry_source="geojson_import"/"kml_import"
    # Return first created property
```

- [x] **Step 5: Add schemas `PropertyImportRequest`, `PropertyImportResponse`**

```python
class PropertyImportRequest(BaseModel):
    geojson: dict[str, Any] | None = None
    kml: str | None = None
    name: str | None = None
    geometry_source: str = "geojson_import"

    @model_validator(mode="after")
    def check_one_source(self):
        if (self.geojson is None) == (self.kml is None):
            raise ValueError("Exactly one of geojson or kml must be provided")
        return self
```

- [x] **Step 6: Run test to verify it passes**

Run: `docker exec infra-api-1 sh -c "cd /app && PYTHONPATH=src:pipelines python3 -m pytest tests/integration/test_geo_import.py -v"`
Expected: PASS

- [x] **Step 7: Commit**

```bash
git add apps/api/src/agrodigital/services/geo_import.py apps/api/src/agrodigital/routers/properties.py apps/api/tests/integration/test_geo_import.py apps/api/src/agrodigital/schemas.py
git commit -m "feat(api): add GeoJSON/KML import endpoint for properties"
```

---

### Task 2: Frontend GeoJSON/KML Import Dialog

**Files:**
- Create: `apps/web/src/components/GeoImportDialog.tsx`
- Modify: `apps/web/src/pages/PropertyGalleryPage.tsx` (add import button)
- Create: `apps/web/src/components/GeoImportDialog.test.tsx`

**Interfaces:**
- Consumes: `useCreateProperty` hook, `apiPost` from lib/api
- Produces: Import button in gallery, dialog with file input + preview

- [x] **Step 1: Write failing test for import dialog**

```tsx
it("opens dialog and parses GeoJSON file", async () => {
  render(<GeoImportDialog onSuccess={mockOnSuccess} />);
  fireEvent.click(screen.getByText("Importar GeoJSON/KML"));
  const file = new File([JSON.stringify(validFeatureCollection)], "farm.geojson", {type: "application/geo+json"});
  fireEvent(screen.getByLabelText("Arquivo GeoJSON ou KML"), {target: {files: [file]}});
  await waitFor(() => expect(screen.getByText("Propriedade importada")).toBeInTheDocument());
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `npm --prefix apps/web run test -- --run src/components/GeoImportDialog.test.tsx`
Expected: FAIL (component not implemented)

- [x] **Step 3: Implement `GeoImportDialog` component**

```tsx
export function GeoImportDialog({ onSuccess, onClose }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<GeoJSON.FeatureCollection | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result as string);
        // Validate GeoJSON structure
        setPreview(parsed);
        setError(null);
      } catch {
        setError("Arquivo GeoJSON inválido");
      }
    };
    reader.readAsText(f);
  };

  const handleSubmit = async () => {
    if (!preview) return;
    // Call API /properties/import
  };

  return (
    <Dialog open={true} onClose={onClose}>
      <DialogHeader>Importar GeoJSON/KML</DialogHeader>
      <input type="file" accept=".geojson,.json,.kml" onChange={handleFileChange} />
      {preview && <pre>{JSON.stringify(preview, null, 2)}</pre>}
      {error && <p className="error">{error}</p>}
      <DialogActions>
        <Button onClick={handleSubmit}>Importar</Button>
      </DialogActions>
    </Dialog>
  );
}
```

- [x] **Step 4: Add import button to `PropertyGalleryPage`**

```tsx
<Button variant="outline" onClick={() => setShowImportDialog(true)}>
  Importar GeoJSON/KML
</Button>
```

- [x] **Step 5: Run test to verify it passes**

Run: `npm --prefix apps/web run test -- --run src/components/GeoImportDialog.test.tsx`
Expected: PASS

- [x] **Step 6: Commit**

```bash
git add apps/web/src/components/GeoImportDialog.tsx apps/web/src/pages/PropertyGalleryPage.tsx apps/web/src/components/GeoImportDialog.test.tsx
git commit -m "feat(web): add GeoJSON/KML import dialog to property gallery"
```

---

### Task 3: Enhanced Time Series Chart (Zoom, Date Range, Multi-series)

**Files:**
- Modify: `apps/web/src/components/NdviTimeSeriesChart.tsx` (add zoom, date picker, NDWI overlay)
- Modify: `apps/web/src/hooks/useObservability.ts` (add date range params)
- Create: `apps/web/src/components/TimeSeriesChart.test.tsx`

**Interfaces:**
- Consumes: `useNdviTimeSeries` hook, `NdviTimeSeries` type
- Produces: Interactive chart with zoom/pan, date range selector, NDVI+NDWI toggle

- [x] **Step 1: Write failing test for enhanced chart**

```tsx
it("shows date range picker and zooms on brush", async () => {
  render(<NdviTimeSeriesChart propertyId="p1" />);
  await waitFor(() => expect(screen.getByRole("slider")).toBeInTheDocument()); // date range
  // Simulate brush selection
  fireEvent(screen.getByRole("slider"), {nativeEvent: {detail: {start: "2026-10-01", end: "2026-11-01"}}});
  await waitFor(() => expect(screen.getByText("2026-10-01")).toBeInTheDocument());
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `npm --prefix apps/web run test -- --run src/components/TimeSeriesChart.test.tsx`
Expected: FAIL (features not implemented)

- [x] **Step 3: Add date range state and brush zoom to `NdviTimeSeriesChart`**

```tsx
const [dateRange, setDateRange] = useState<{start: Date; end: Date} | null>(null);
const [showNdwi, setShowNdwi] = useState(false);

// Use recharts Brush or custom SVG brush for zoom
// Filter dataPoints by dateRange before rendering
// Add toggle: "Mostrar NDWI" checkbox
```

- [x] **Step 4: Update `useNdviTimeSeries` to accept date range**

```typescript
export function useNdviTimeSeries(propertyId: string | undefined, options?: {startDate?: string; endDate?: string; showNdwi?: boolean}) {
  return useQuery({
    queryKey: ["ndvi-timeseries", propertyId, options],
    queryFn: async () => apiPost(`/properties/${propertyId}/ndvi/timeseries`, {
      property_id: propertyId,
      start_date: options?.startDate,
      end_date: options?.endDate,
      interpolation: true,
      max_cloud_cover: 20.0,
      include_ndwi: options?.showNdwi,
    })
  });
}
```

- [x] **Step 5: Run test to verify it passes**

Run: `npm --prefix apps/web run test -- --run src/components/TimeSeriesChart.test.tsx`
Expected: PASS

- [x] **Step 6: Commit**

```bash
git add apps/web/src/components/NdviTimeSeriesChart.tsx apps/web/src/hooks/useObservability.ts apps/web/src/components/TimeSeriesChart.test.tsx
git commit -m "feat(web): enhance NDVI time series chart with zoom, date range, NDWI overlay"
```

---

### Task 4: Property Boundary Editing Mode

**Files:**
- Modify: `apps/web/src/components/PropertyDrawingViewer.tsx` (add edit mode)
- Modify: `apps/web/src/pages/PropertyDrawingView.tsx` (add edit button, save)
- Create: `apps/web/src/components/PropertyDrawingEditor.tsx` (extracted edit logic)
- Create: `apps/web/src/components/PropertyDrawingEditor.test.tsx`

**Interfaces:**
- Consumes: `useUpdatePropertyGeometry` hook, `PropertyGeometryUpdate` schema
- Produces: Edit mode with vertex drag, add/remove vertices, save/cancel

- [x] **Step 1: Write failing test for edit mode**

```tsx
it("enters edit mode and allows vertex drag", async () => {
  render(<PropertyDrawingView property={mockProperty} elements={[]} />);
  fireEvent.click(screen.getByText("Editar perímetro"));
  await waitFor(() => expect(screen.getByText("Salvar")).toBeInTheDocument());
  // Drag vertex
  fireEvent.drag(screen.getByTestId("property-vertex-0"), {clientX: 100, clientY: 100});
  fireEvent.click(screen.getByText("Salvar"));
  await waitFor(() => expect(apiPut).toHaveBeenCalledWith("/properties/.../geometry", expect.any(Object)));
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `npm --prefix apps/web run test -- --run src/components/PropertyDrawingEditor.test.tsx`
Expected: FAIL (edit mode not implemented)

- [x] **Step 3: Add edit mode state to `PropertyDrawingViewer`**

```tsx
const [editMode, setEditMode] = useState(false);
const [draftVertices, setDraftVertices] = useState<Point[]>(propertyPoints);

// On edit mode: render draggable vertices, show add-vertex on edge hover
// On save: call onGeometryChange(draftVertices) callback
```

- [x] **Step 4: Add edit controls to `PropertyDrawingView`**

```tsx
const [editMode, setEditMode] = useState(false);
const handleSave = async (newVertices: Point[]) => {
  await updatePropertyGeometry.mutateAsync({
    geometry: {type: "Polygon", coordinates: [[...newVertices, newVertices[0]]]}
  });
  setEditMode(false);
};
```

- [x] **Step 5: Run test to verify it passes**

Run: `npm --prefix apps/web run test -- --run src/components/PropertyDrawingEditor.test.tsx`
Expected: PASS

- [x] **Step 6: Commit**

```bash
git add apps/web/src/components/PropertyDrawingViewer.tsx apps/web/src/pages/PropertyDrawingView.tsx apps/web/src/components/PropertyDrawingEditor.tsx apps/web/src/components/PropertyDrawingEditor.test.tsx
git commit -m "feat(web): add property boundary editing mode with vertex drag"
```

---

### Task 5: Demo Data Loader (Simulated Property with Observations)

**Files:**
- Create: `apps/api/src/agrodigital/services/demo_data.py`
- Modify: `apps/api/src/agrodigital/routers/properties.py` (add `/demo` endpoint)
- Create: `apps/web/src/components/DemoDataLoader.tsx`
- Modify: `apps/web/src/pages/PropertyGalleryPage.tsx` (add "Carregar demo" button)
- Create: `apps/api/tests/integration/test_demo_data.py`
- Create: `apps/web/src/components/DemoDataLoader.test.tsx`

**Interfaces:**
- Consumes: `PropertyCreate`, `TerritoryElement`, indicator/alert/terrain services
- Produces: `POST /properties/demo` creates property with simulated elements, indicators, alerts, terrain

- [x] **Step 1: Write failing test for demo endpoint**

```python
def test_create_demo_property(db_session, owner):
    client = TestClient(app)
    response = client.post("/api/v1/properties/demo", headers=auth_headers)
    assert response.status_code == 201
    data = response.json()
    assert data["name"].startswith("Demo")
    # Verify simulated elements, indicators, alerts created
```

- [x] **Step 2: Run test to verify it fails**

Run: `docker exec infra-api-1 sh -c "cd /app && PYTHONPATH=src:pipelines python3 -m pytest tests/integration/test_demo_data.py -v"`
Expected: FAIL (endpoint not implemented)

- [x] **Step 3: Implement `DemoDataService` in `demo_data.py`**

```python
def create_demo_property(session: Session, owner_id: UUID) -> Property:
    """Create a property with realistic simulated data for onboarding."""
    # 1. Create property with polygon in MG
    # 2. Add elements: lavoura, pastagem, casa, açude, cerca
    # 3. Add NDVI/NDWI indicators (simulated: true)
    # 4. Add alerts (simulated: true)
    # 5. Add terrain (vegetation, water, topography) from OSM/NASA
    # 6. All with simulated: true, source "simulado", validation_status "pending"
    return property
```

- [x] **Step 4: Add demo endpoint to `properties.py`**

```python
@router.post("/demo", response_model=PropertyRead, status_code=status.HTTP_201_CREATED)
def create_demo_property(
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PropertyRead:
    property_ = create_demo_property(session, current_user.id)
    return _property_read(property_)
```

- [x] **Step 5: Implement frontend `DemoDataLoader` component**

```tsx
export function DemoDataLoader({ onSuccess }: Props) {
  const createDemo = useCreateDemoProperty(); // new hook
  const handleLoad = () => createDemo.mutate({}, {onSuccess});
  return <Button onClick={handleLoad} variant="secondary">Carregar propriedade demo</Button>;
}
```

- [x] **Step 6: Run tests to verify they pass**

Run: `docker exec infra-api-1 ... pytest tests/integration/test_demo_data.py -v`
Run: `npm --prefix apps/web run test -- --run src/components/DemoDataLoader.test.tsx`
Expected: PASS

- [x] **Step 7: Commit**

```bash
git add apps/api/src/agrodigital/services/demo_data.py apps/api/src/agrodigital/routers/properties.py apps/api/tests/integration/test_demo_data.py apps/web/src/components/DemoDataLoader.tsx apps/web/src/pages/PropertyGalleryPage.tsx apps/web/src/components/DemoDataLoader.test.tsx
git commit -m "feat: add demo property loader with simulated observations for onboarding"
```

---

### Task 6: Exportable Property Report (GeoJSON + HTML/PDF)

**Files:**
- Create: `apps/api/src/agrodigital/services/report.py`
- Modify: `apps/api/src/agrodigital/routers/properties.py` (add `/report` endpoint)
- Create: `apps/web/src/components/ReportGenerator.tsx`
- Modify: `apps/web/src/pages/PropertyDrawingView.tsx` (add "Gerar relatório" button)
- Create: `apps/api/tests/integration/test_report.py`
- Create: `apps/web/src/components/ReportGenerator.test.tsx`

**Interfaces:**
- Consumes: Property, elements, indicators, alerts, terrain, CAR audit, credit risk, RAG
- Produces: `GET /properties/{id}/report?format=geojson|html|pdf` with full data + disclaimers

- [x] **Step 1: Write failing test for report endpoint**

```python
def test_generate_property_report(db_session, owner, property_):
    client = TestClient(app)
    # Create some elements, indicators, alerts
    response = client.get(f"/api/v1/properties/{property_.id}/report?format=geojson", headers=auth_headers)
    assert response.status_code == 200
    assert response.headers["Content-Type"] == "application/geo+json"
    # Verify structure includes property, elements, disclaimers
```

- [x] **Step 2: Run test to verify it fails**

Run: `docker exec infra-api-1 ... pytest tests/integration/test_report.py -v`
Expected: FAIL (endpoint not implemented)

- [x] **Step 3: Implement `ReportService` in `report.py`**

```python
def generate_geojson_report(property: Property, elements: list, indicators: list, alerts: list, terrain: TerrainSnapshot | None) -> dict:
    """Generate FeatureCollection with property, elements, and metadata."""
    features = [
        property_to_feature(property),
        *[element_to_feature(e) for e in elements],
    ]
    return {
        "type": "FeatureCollection",
        "features": features,
        "metadata": {
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "disclaimer": "Relatório observacional; não constitui diagnóstico, laudo ou regularização.",
            "sources": ["user_drawing", "osm", "nasa_dem", "sentinel2"],
            "validation_status": property.validation_status,
        }
    }

def generate_html_report(...) -> str:
    """Generate HTML report with tables, charts (base64), disclaimers."""
    # Use Jinja2 template
```

- [x] **Step 4: Add report endpoint to `properties.py`**

```python
@router.get("/{property_id}/report")
def get_property_report(
    property_id: UUID,
    format: Literal["geojson", "html", "pdf"] = Query(default="geojson"),
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    property_ = get_owned_property(property_id, session, current_user)
    # Gather all related data
    # Generate report based on format
    # Return Response with appropriate media type
```

- [x] **Step 5: Implement frontend `ReportGenerator` component**

```tsx
export function ReportGenerator({ propertyId }: Props) {
  const [format, setFormat] = useState<"geojson" | "html" | "pdf">("geojson");
  const handleGenerate = async () => {
    const blob = await apiGet(`/properties/${propertyId}/report?format=${format}`, {responseType: "blob"});
    saveAs(blob, `relatorio-propriedade-${propertyId}.${format}`);
  };
  return (
    <select value={format} onChange={(e) => setFormat(e.target.value)}>
      <option value="geojson">GeoJSON</option>
      <option value="html">HTML</option>
      <option value="pdf">PDF</option>
    </select>
    <Button onClick={handleGenerate}>Gerar e baixar</Button>
  );
}
```

- [x] **Step 6: Run tests to verify they pass**

Run: `docker exec infra-api-1 ... pytest tests/integration/test_report.py -v`
Run: `npm --prefix apps/web run test -- --run src/components/ReportGenerator.test.tsx`
Expected: PASS

- [x] **Step 7: Commit**

```bash
git add apps/api/src/agrodigital/services/report.py apps/api/src/agrodigital/routers/properties.py apps/api/tests/integration/test_report.py apps/web/src/components/ReportGenerator.tsx apps/web/src/pages/PropertyDrawingView.tsx apps/web/src/components/ReportGenerator.test.tsx
git commit -m "feat: add exportable property report (GeoJSON/HTML/PDF) with disclaimers"
```

---

Decisão adotada para este scaffold: `format=pdf` responde 501 com orientação para gerar o HTML e usar Imprimir > Salvar como PDF no navegador. Justificativa: sem dependência de geração de PDF binário no backend, o relatório HTML atende à exportação em PDF sem inventar conteúdo ou adicionar bibliotecas não decididas.

## Summary

This plan implements 6 high-impact user features:
1. **GeoJSON/KML Import** — users bring their own boundaries
2. **Import Dialog** — accessible frontend for file upload
3. **Enhanced Time Series** — zoom, date range, NDVI+NDWI overlay
4. **Boundary Editing** — drag vertices, add/remove, save
5. **Demo Data Loader** — one-click simulated property for onboarding
6. **Exportable Reports** — GeoJSON/HTML/PDF with full metadata and disclaimers

Each task is independently testable and follows existing patterns. Total estimated effort: ~20-25 focused commits across backend and frontend.

**Next step:** Please review the plan. Which execution approach would you prefer?
- **Subagent-driven** — thorough, independent review per task
- **Native** — I implement all tasks in this session, single review at end