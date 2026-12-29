from collections.abc import Iterator
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from geoalchemy2.shape import from_shape
from shapely.geometry import shape

from agrodigital.db import get_db
from agrodigital.main import app
from agrodigital.models import Indicator, Property, User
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


@pytest.fixture
def owner(db_session) -> User:
    user = User(
        name="Produtor serie temporal",
        email=f"serie-{uuid4().hex}@simulado.local",
        password_hash="simulado",
    )
    db_session.add(user)
    db_session.commit()
    return user


@pytest.fixture
def property_(db_session, owner) -> Property:
    record = Property(
        owner_id=owner.id,
        name="Fazenda Serie",
        geometry=from_shape(shape(PROPERTY_POLYGON), srid=4326),
        area_ha=Decimal("100.0000"),
        perimeter_m=Decimal("4000.00"),
        validation_status="validated",
        created_by=owner.id,
    )
    db_session.add(record)
    db_session.commit()
    return record


@pytest.fixture
def client(db_session, owner) -> Iterator[TestClient]:
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: owner
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_timeseries_includes_ndwi_only_when_requested(db_session, client, property_, owner):
    now = datetime.now(timezone.utc)
    db_session.add_all(
        [
            Indicator(
                property_id=property_.id,
                code="NDVI",
                value=0.52,
                unit="ratio",
                method="NDVI_sentinel2_zonal_mean",
                computed_at=now,
                created_by=owner.id,
            ),
            Indicator(
                property_id=property_.id,
                code="NDWI",
                value=-0.15,
                unit="ratio",
                method="NDWI_sentinel2_zonal_mean",
                computed_at=now,
                created_by=owner.id,
            ),
        ]
    )
    db_session.commit()

    payload = {
        "property_id": str(property_.id),
        "start_date": (now - timedelta(days=1)).isoformat(),
        "end_date": (now + timedelta(minutes=1)).isoformat(),
        "interpolation": False,
    }
    first = client.post(f"/api/v1/properties/{property_.id}/ndvi/timeseries", json=payload)
    assert first.status_code == 200
    assert len(first.json()["data_points"]) == 1
    assert first.json()["ndwi_points"] == []

    second = client.post(
        f"/api/v1/properties/{property_.id}/ndvi/timeseries",
        json={**payload, "include_ndwi": True},
    )
    assert second.status_code == 200
    assert len(second.json()["ndwi_points"]) == 1
    assert second.json()["ndwi_points"][0]["value"] == -0.15
