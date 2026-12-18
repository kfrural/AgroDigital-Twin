from collections.abc import Iterator
from decimal import Decimal
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from geoalchemy2.shape import from_shape
from shapely.geometry import box
from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.db import get_db
from agrodigital.main import app
from agrodigital.models import DataSource, Indicator, Property, User
from agrodigital.routers.auth import get_current_user

pytestmark = pytest.mark.integration


@pytest.fixture
def client(db_session: Session) -> Iterator[TestClient]:
    app.dependency_overrides[get_db] = lambda: db_session
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_user_created_indicator_is_pending_and_audited(
    client: TestClient, db_session: Session
) -> None:
    user = User(
        name="Produtor indicador",
        email=f"indicador-{uuid4().hex}@simulado.local",
        password_hash="simulado",
    )
    source = DataSource(
        name=f"Fonte indicador {uuid4().hex}",
        source_type="simulado",
        license="simulado",
    )
    db_session.add_all([user, source])
    db_session.flush()
    property_ = Property(
        owner_id=user.id,
        name="Propriedade do indicador",
        geometry=from_shape(box(0, 0, 0.01, 0.01), srid=4326),
        area_ha=Decimal("1"),
        perimeter_m=Decimal("400"),
    )
    db_session.add(property_)
    db_session.commit()
    app.dependency_overrides[get_current_user] = lambda: user

    response = client.post(
        f"/api/v1/properties/{property_.id}/indicators",
        json={
            "source_id": str(source.id),
            "code": "NDVI",
            "value": 0.5,
            "unit": "ratio",
        },
    )

    assert response.status_code == 201, response.json()
    assert response.json()["validation_status"] == "pending"
    indicator = db_session.scalar(select(Indicator))
    assert indicator is not None
    assert indicator.created_by == user.id
