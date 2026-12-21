from collections.abc import Iterator
from decimal import Decimal
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from geoalchemy2.shape import from_shape
from shapely.geometry import box
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from agrodigital.config import Settings, get_settings
from agrodigital.db import get_db
from agrodigital.main import app
from agrodigital.models import (
    DataSource,
    Indicator,
    Property,
    TerritoryElement,
    User,
)

pytestmark = pytest.mark.integration

PROPERTY_ID = UUID("33333333-3333-4333-8333-333333333333")
ELEMENT_ID = UUID("66666666-6666-4666-8666-666666666661")
SOURCE_ID = UUID("44444444-4444-4444-8444-444444444444")
OBSERVED_AT = "2026-01-01T00:00:00+00:00"
TOKEN = "segredo-de-teste"


@pytest.fixture
def client(db_session: Session) -> Iterator[TestClient]:
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_settings] = lambda: Settings(
        _env_file=None, indicator_service_token=TOKEN
    )
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def seed_scenario(session: Session, *, element_geometry: object) -> None:
    owner = User(
        id=UUID("77777777-7777-4777-8777-777777777777"),
        name="Simulado",
        email="integracao-indicadores@example.invalid",
        password_hash="simulado",
    )
    source = DataSource(
        id=SOURCE_ID,
        name="Simulado integração",
        source_type="simulado",
        license="simulado",
    )
    property_ = Property(
        id=PROPERTY_ID,
        owner_id=owner.id,
        name="Propriedade simulada",
        geometry=from_shape(box(0, 0, 0.01, 0.01), srid=4326),
        area_ha=Decimal("1"),
        perimeter_m=Decimal("400"),
    )
    element = TerritoryElement(
        id=ELEMENT_ID,
        property_id=PROPERTY_ID,
        category="plot",
        geometry=from_shape(element_geometry, srid=4326),
    )
    session.add_all([owner, source, property_, element])
    session.commit()


def payload(value: float = 0.62) -> dict:
    return {
        "records": [
            {
                "property_id": str(PROPERTY_ID),
                "element_id": str(ELEMENT_ID),
                "source_id": str(SOURCE_ID),
                "code": "NDVI",
                "value": value,
                "unit": "ratio",
                "observed_at": OBSERVED_AT,
                "method": "NDVI_sentinel2_zonal_mean",
            }
        ]
    }


def test_ingest_creates_pending_indicators(
    client: TestClient, db_session: Session
) -> None:
    seed_scenario(db_session, element_geometry=box(0.001, 0.001, 0.005, 0.005))

    response = client.post(
        "/api/v1/internal/indicators",
        json=payload(),
        headers={"X-Service-Token": TOKEN},
    )

    assert response.status_code == 200, response.json()
    assert response.json() == {"created": 1, "updated": 0}
    indicator = db_session.scalar(select(Indicator))
    assert indicator is not None
    assert indicator.validation_status == "pending"
    assert indicator.source_id == SOURCE_ID
    assert indicator.method == "NDVI_sentinel2_zonal_mean"
    assert indicator.period_start is not None
    assert indicator.period_start.isoformat() == OBSERVED_AT


def test_ingest_updates_existing_indicator_without_duplicating(
    client: TestClient, db_session: Session
) -> None:
    seed_scenario(db_session, element_geometry=box(0.001, 0.001, 0.005, 0.005))
    headers = {"X-Service-Token": TOKEN}

    first = client.post("/api/v1/internal/indicators", json=payload(), headers=headers)
    second = client.post(
        "/api/v1/internal/indicators", json=payload(0.71), headers=headers
    )

    assert first.json() == {"created": 1, "updated": 0}
    assert second.json() == {"created": 0, "updated": 1}
    assert db_session.scalar(select(func.count()).select_from(Indicator)) == 1
    indicator = db_session.scalar(select(Indicator))
    assert indicator is not None
    assert indicator.value == 0.71


def test_ingest_rejects_element_outside_property(
    client: TestClient, db_session: Session
) -> None:
    seed_scenario(db_session, element_geometry=box(1, 1, 2, 2))

    response = client.post(
        "/api/v1/internal/indicators",
        json=payload(),
        headers={"X-Service-Token": TOKEN},
    )

    assert response.status_code == 422
    assert db_session.scalar(select(func.count()).select_from(Indicator)) == 0


def test_ingest_rejects_wrong_token(
    client: TestClient, db_session: Session
) -> None:
    seed_scenario(db_session, element_geometry=box(0.001, 0.001, 0.005, 0.005))

    response = client.post(
        "/api/v1/internal/indicators",
        json=payload(),
        headers={"X-Service-Token": "errado"},
    )

    assert response.status_code == 401
    assert db_session.scalar(select(func.count()).select_from(Indicator)) == 0
