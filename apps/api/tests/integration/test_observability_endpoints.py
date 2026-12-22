from collections.abc import Iterator
from datetime import datetime, timezone
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from geoalchemy2.shape import from_shape
from shapely.geometry import box, mapping, shape

from agrodigital.db import get_db
from agrodigital.main import app
from agrodigital.models import Alert, Indicator, Property, TerritoryElement, User
from agrodigital.routers.auth import get_current_user

pytestmark = pytest.mark.integration

PROPERTY_POLYGON = {
    "type": "Polygon",
    "coordinates": [
        [
            [-43.9400, -19.9200],
            [-43.9300, -19.9200],
            [-43.9300, -19.9100],
            [-43.9400, -19.9100],
            [-43.9400, -19.9200],
        ]
    ],
}
RL_POLYGON = mapping(box(-43.939, -19.919, -43.936, -19.916))
APP_POLYGON = mapping(box(-43.9395, -19.9195, -43.9305, -19.9105))
WATER_POLYGON = mapping(box(-43.935, -19.915, -43.934, -19.914))
INVALID_GEOMETRY = {"type": "Polygon", "coordinates": [[[0, 0], [1, 1], [1, 0], [0, 1], [0, 0]]]}


@pytest.fixture
def users(db_session) -> tuple[User, User]:
    owner = User(
        name="Produtor observabilidade",
        email="owner@observabilidade.simulado.local",
        password_hash="simulado",
    )
    other = User(
        name="Outro produtor",
        email="other@observabilidade.simulado.local",
        password_hash="simulado",
    )
    db_session.add_all([owner, other])
    db_session.commit()
    return owner, other


@pytest.fixture
def property_(db_session, users) -> Property:
    record = Property(
        owner_id=users[0].id,
        name="Fazenda Observabilidade",
        municipality="Belo Horizonte",
        state="MG",
        geometry=from_shape(shape(PROPERTY_POLYGON), srid=4326),
        area_ha=Decimal("100.0000"),
        perimeter_m=Decimal("4000.00"),
        validation_status="validated",
        created_by=users[0].id,
    )
    db_session.add(record)
    db_session.commit()
    return record


@pytest.fixture
def scenario(db_session, users, property_) -> dict:
    water = TerritoryElement(
        property_id=property_.id,
        category="water",
        name="Curso d'água validado",
        geometry=from_shape(shape(WATER_POLYGON), srid=4326),
        validation_status="confirmed",
        created_by=users[0].id,
    )
    alert = Alert(
        property_id=property_.id,
        kind="drought",
        severity="critical",
        title="Seca observada",
        description="Déficit hídrico observado nos últimos 30 dias.",
        evidence={"source": "simulado"},
        confidence=Decimal("0.7500"),
        observed_at=datetime.now(timezone.utc),
        status="open",
        created_by=users[0].id,
    )
    indicator = Indicator(
        property_id=property_.id,
        code="DEFICIT",
        value=140.0,
        unit="mm",
        method="INMET_NASA_POWER_estimativa",
        computed_at=datetime.now(timezone.utc),
        created_by=users[0].id,
    )
    db_session.add_all([water, alert, indicator])
    db_session.commit()
    return {"water": water, "alert": alert, "indicator": indicator}


@pytest.fixture
def client(db_session, users) -> Iterator[TestClient]:
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: users[0]
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def other_client(db_session, users) -> Iterator[TestClient]:
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: users[1]
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_car_audit_reports_declarative_divergences(client, property_):
    response = client.post(
        f"/api/v1/properties/{property_.id}/car-audit",
        json={
            "car_app_geometry": APP_POLYGON,
            "car_rl_geometry": RL_POLYGON,
            "declared_rl_percentage": 20.0,
            "car_number": "MG-0000000-0000000",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["overall_status"] in {"major_divergence", "critical_divergence"}
    assert data["total_divergences"] >= 1
    assert data["methodology"]
    assert "não substitui" in data["disclaimer"].lower()
    assert data["summary"]["simulated"] is False
    types = {item["type"] for item in data["divergences"]}
    assert "rl_percentage" in types or "app_hydrography" in types
    assert all(item["evidence"].get("observed_at") or item["evidence"].get("method") for item in data["divergences"])


def test_car_audit_rejects_invalid_geometry_with_422(client, property_):
    response = client.post(
        f"/api/v1/properties/{property_.id}/car-audit",
        json={"car_rl_geometry": INVALID_GEOMETRY},
    )
    assert response.status_code == 422


def test_car_audit_report_and_divergences_and_methodology(client, property_):
    report = client.get(f"/api/v1/properties/{property_.id}/car-audit/report")
    assert report.status_code == 200
    assert report.json()["property_id"] == str(property_.id)

    divergences = client.get(f"/api/v1/properties/{property_.id}/car-audit/divergences")
    assert divergences.status_code == 200
    assert divergences.json()["total"] == report.json()["total_divergences"]

    methodology = client.get(f"/api/v1/properties/{property_.id}/car-audit/methodology")
    assert methodology.status_code == 200
    assert any("SICAR" in s for s in methodology.json()["sources_not_integrated"])


def test_car_audit_is_isolated_by_owner(other_client, property_):
    response = other_client.post(
        f"/api/v1/properties/{property_.id}/car-audit", json={}
    )
    assert response.status_code in (403, 404)


def test_credit_risk_combines_climate_and_legal(client, property_, scenario):
    response = client.get(f"/api/v1/properties/{property_.id}/credit-risk")
    assert response.status_code == 200
    data = response.json()
    assert 0 <= data["score"] <= 100
    assert data["climate_score"] > 0
    assert data["legal_score"] > 0
    assert data["level"] in {"low", "moderate", "high", "critical"}
    assert data["confidence"] > 0
    assert "não constitui análise de crédito" in data["disclaimer"].lower()
    assert data["data_gaps"]
    codes = {factor["code"] for factor in data["factors"]}
    assert "drought" in codes
    assert "water_deficit" in codes
    assert "car_not_informed" in codes
    methodology = client.get(f"/api/v1/properties/{property_.id}/credit-risk/methodology")
    assert methodology.status_code == 200
    assert "disclaimer" in methodology.json()


def test_credit_risk_with_car_number_reduces_legal_factor(client, property_):
    without_car = client.get(f"/api/v1/properties/{property_.id}/credit-risk").json()
    with_car = client.get(
        f"/api/v1/properties/{property_.id}/credit-risk", params={"car_number": "MG-123"}
    ).json()
    assert with_car["legal_score"] < without_car["legal_score"]


def test_credit_risk_is_isolated_by_owner(other_client, property_):
    response = other_client.get(f"/api/v1/properties/{property_.id}/credit-risk")
    assert response.status_code in (403, 404)


def test_rag_query_returns_citations_and_context(client, property_):
    response = client.post(
        "/api/v1/rag/query",
        json={"query": "Qual o percentual de Reserva Legal no Cerrado?", "property_id": str(property_.id)},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["citations"]
    assert any("lei12651" in c["document_id"] for c in data["citations"])
    assert data["context"]["name"] == property_.name
    assert data["method"] == "bm25_lexical_retrieval_local_corpus_v1"
    assert data["validation_status"] == "pending"
    assert "não substitui" in data["disclaimer"].lower()


def test_rag_documents_and_filter(client, property_):
    docs = client.get("/api/v1/rag/documents")
    assert docs.status_code == 200
    assert len(docs.json()) >= 6
    response = client.post(
        "/api/v1/rag/query",
        json={"query": "NDVI e nuvem no Sentinel-2", "category": "observacao"},
    )
    assert response.status_code == 200
    assert all(c["document_id"] == "sentinel2-indices" for c in response.json()["citations"])


def test_rag_isolates_property_context(other_client, property_):
    response = other_client.post(
        "/api/v1/rag/query",
        json={"query": "Reserva Legal", "property_id": str(property_.id)},
    )
    assert response.status_code in (403, 404)


def test_dashboard_summary_aggregates_only_owned_properties(client, property_, scenario, users):
    response = client.get("/api/v1/dashboard/summary")
    assert response.status_code == 200
    data = response.json()
    assert data["owner_id"] == str(users[0].id)
    assert data["properties_count"] == 1
    assert data["total_area_ha"] == 100.0
    assert data["total_elements_count"] == 1
    assert data["open_alerts_count"] == 1
    assert data["simulated"] is False
    assert "não diagnóstico" in data["disclaimer"]

    other = TestClient(app)
    app.dependency_overrides[get_current_user] = lambda: users[1]
    try:
        empty = other.get("/api/v1/dashboard/summary")
        assert empty.status_code == 200
        assert empty.json()["properties_count"] == 0
        assert empty.json()["open_alerts_count"] == 0
    finally:
        app.dependency_overrides[get_current_user] = lambda: users[0]


def test_weather_forecast_returns_source_and_disclaimer(client, property_, monkeypatch):
    from agrodigital.services import climate as climate_module

    async def fake_fetch(self, latitude, longitude, days=7):
        return {
            "available": True,
            "source": "Open-Meteo Forecast (ECMWF/ICON)",
            "method": "previsao_diaria_grade_modelo_global",
            "generated_at": datetime.now(timezone.utc),
            "latitude": latitude,
            "longitude": longitude,
            "days": [
                {
                    "date": "2026-12-23",
                    "temperature_max_c": 28.0,
                    "temperature_min_c": 17.0,
                    "precipitation_mm": 4.5,
                    "wind_speed_max_ms": 12.0,
                }
            ],
            "disclaimer": climate_module.ClimateService.FORECAST_DISCLAIMER,
        }

    monkeypatch.setattr(climate_module.ClimateService, "fetch_forecast", fake_fetch)
    response = client.get(
        f"/api/v1/properties/{property_.id}/climate/forecast", params={"days": 3}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["available"] is True
    assert "Open-Meteo" in data["source"]
    assert len(data["days"]) == 1
    assert "não diagnóstico" in data["disclaimer"]


def test_weather_forecast_is_isolated_by_owner(other_client, property_):
    response = other_client.get(f"/api/v1/properties/{property_.id}/climate/forecast")
    assert response.status_code in (403, 404)


def test_crop_prediction_without_trained_model_returns_503(client, property_, tmp_path):
    from agrodigital.config import Settings, get_settings

    original = app.dependency_overrides.get(get_settings)
    app.dependency_overrides[get_settings] = lambda: Settings(model_dir=str(tmp_path))
    try:
        info = client.get(f"/api/v1/properties/{property_.id}/crop-prediction/model-info")
        assert info.status_code == 200
        assert info.json()["available"] is False

        response = client.get(f"/api/v1/properties/{property_.id}/crop-prediction/predict")
        assert response.status_code == 503
        assert "não treinado" in response.json()["detail"]["message"]
        assert "não é laudo" in response.json()["detail"]["disclaimer"].lower()
    finally:
        if original is None:
            app.dependency_overrides.pop(get_settings, None)
        else:
            app.dependency_overrides[get_settings] = original
