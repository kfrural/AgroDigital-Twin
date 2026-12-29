from collections.abc import Iterator
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from agrodigital.db import get_db
from agrodigital.main import app
from agrodigital.models import Property, User
from agrodigital.routers.auth import get_current_user
from agrodigital.services.demo_data import create_demo_property

pytestmark = pytest.mark.integration


@pytest.fixture
def users(db_session) -> tuple[User, User]:
    owner = User(
        name="Produtor relatório",
        email=f"report-owner-{uuid4().hex}@simulado.local",
        password_hash="simulado",
    )
    other = User(
        name="Outro produtor relatório",
        email=f"report-other-{uuid4().hex}@simulado.local",
        password_hash="simulado",
    )
    db_session.add_all([owner, other])
    db_session.commit()
    return owner, other


@pytest.fixture
def client(db_session, users) -> Iterator[TestClient]:
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: users[0]
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def property_(db_session, users) -> Property:
    property_ = create_demo_property(db_session, users[0].id)
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: users[0]
    return property_


def test_report_geojson_includes_metadata_and_disclaimers(client, property_):
    response = client.get(f"/api/v1/properties/{property_.id}/report", params={"format": "geojson"})
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/geo+json")
    assert "attachment;" in response.headers.get("content-disposition", "")

    payload = response.json()
    assert payload["type"] == "FeatureCollection"
    assert len(payload["features"]) >= 6
    assert payload["features"][0]["properties"]["kind"] == "property"
    assert "simulado" in payload["metadata"]["sources"]
    assert payload["metadata"]["simulated"] is True
    assert "não constitui diagnóstico" in payload["metadata"]["disclaimer"].lower()
    assert payload["metadata"]["limitations"]


def test_report_html_includes_observations_and_escapes_input(client, db_session, users, property_):
    property_.name = "<script>alert(1)</script> Fazenda"
    db_session.commit()

    response = client.get(f"/api/v1/properties/{property_.id}/report", params={"format": "html"})
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/html")
    body = response.text
    assert "&lt;script&gt;" in body
    assert "<script>alert(1)</script>" not in body
    assert "Relatório observacional" in body or "não constitui diagnóstico" in body
    assert "NDVI" in body
    assert "simulado" in body.lower()


def test_report_rejects_pdf_with_guidance(client, property_):
    response = client.get(f"/api/v1/properties/{property_.id}/report", params={"format": "pdf"})
    assert response.status_code == 501
    assert "Salvar como PDF" in response.json()["detail"]


def test_report_is_isolated_by_owner(db_session, client, users, property_):
    app.dependency_overrides[get_current_user] = lambda: users[1]
    assert client.get(f"/api/v1/properties/{property_.id}/report").status_code == 404
