import json
from datetime import datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from geoalchemy2.shape import from_shape
from shapely.geometry import Point, box

from agrodigital.db import get_db
from agrodigital.main import app
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.export_geojson import _slugify


class FakeScalars:
    def __init__(self, items: list[object]) -> None:
        self._items = items

    def all(self) -> list[object]:
        return self._items


class FakeSession:
    def __init__(self, property_: object | None, elements: list[object]) -> None:
        self._property = property_
        self._elements = elements

    def scalar(self, _statement: object) -> object | None:
        return self._property

    def scalars(self, _statement: object) -> FakeScalars:
        return FakeScalars(self._elements)


def _sample_property(owner_id: object, name: str = "Fazenda São José"):
    now = datetime(2026, 12, 3, 12, 0, tzinfo=timezone.utc)
    return SimpleNamespace(
        id=uuid4(),
        owner_id=owner_id,
        name=name,
        geometry=from_shape(box(-43.94, -19.92, -43.93, -19.91), srid=4326),
        area_ha=Decimal("12.3456"),
        perimeter_m=Decimal("1500.00"),
        fiscal_module_ha=Decimal("10.0000"),
        size_class="pequena",
        municipality="Santa Bárbara",
        state="MG",
        activities=["pecuaria"],
        geometry_source="user_drawing",
        validation_status="validated",
        created_at=now,
    )


def _sample_element(property_id: object, with_source: bool = True):
    now = datetime(2026, 12, 3, 12, 5, tzinfo=timezone.utc)
    source = (
        SimpleNamespace(
            id=uuid4(),
            name="Sentinel-2",
            source_type="satellite",
            license="Copernicus open data",
            validation_status="validated",
        )
        if with_source
        else None
    )
    return SimpleNamespace(
        id=uuid4(),
        property_id=property_id,
        category="casa",
        name="Casa principal",
        geometry=from_shape(Point(-43.935, -19.915), srid=4326),
        source=source,
        observed_at=now,
        detection_method="manual",
        confidence=Decimal("0.8500"),
        validation_status="validated",
        attributes={"simulated": False},
        created_at=now,
    )


@pytest.fixture
def fake_user():
    return SimpleNamespace(id=uuid4(), name="Produtor", is_active=True)


def test_slugify_normalizes_accents_and_punctuation() -> None:
    assert _slugify("Fazenda São José - Gleba 02!") == "fazenda-sao-jose-gleba-02"
    assert _slugify("   ") == "propriedade"


def test_export_geojson_endpoint_returns_feature_collection(fake_user) -> None:
    property_ = _sample_property(fake_user.id)
    element = _sample_element(property_.id)
    session = FakeSession(property_, [element])
    app.dependency_overrides[get_db] = lambda: session
    app.dependency_overrides[get_current_user] = lambda: fake_user
    try:
        with TestClient(app) as client:
            response = client.get(f"/api/v1/properties/{property_.id}/geojson")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/geo+json")
    disposition = response.headers["content-disposition"]
    assert "propriedade-fazenda-sao-jose-" in disposition
    assert disposition.endswith('.geojson"')
    body = json.loads(response.content)
    assert body["type"] == "FeatureCollection"
    assert len(body["features"]) == 2
    prop_props = body["features"][0]["properties"]
    assert prop_props["kind"] == "property"
    assert prop_props["area_ha"] == 12.3456
    assert prop_props["fiscal_module_ha"] == 10.0
    assert prop_props["size_class"] == "pequena"
    elem_props = body["features"][1]["properties"]
    assert elem_props["kind"] == "element"
    assert elem_props["category"] == "casa"
    assert elem_props["confidence"] == 0.85
    assert elem_props["source"]["name"] == "Sentinel-2"


def test_export_geojson_without_elements_returns_only_property(fake_user) -> None:
    property_ = _sample_property(fake_user.id)
    session = FakeSession(property_, [])
    app.dependency_overrides[get_db] = lambda: session
    app.dependency_overrides[get_current_user] = lambda: fake_user
    try:
        with TestClient(app) as client:
            response = client.get(f"/api/v1/properties/{property_.id}/geojson")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    body = json.loads(response.content)
    assert len(body["features"]) == 1


def test_export_geojson_returns_404_when_not_owned(fake_user) -> None:
    session = FakeSession(None, [])
    app.dependency_overrides[get_db] = lambda: session
    app.dependency_overrides[get_current_user] = lambda: fake_user
    try:
        with TestClient(app) as client:
            response = client.get(f"/api/v1/properties/{uuid4()}/geojson")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 404


def test_export_geojson_requires_authentication() -> None:
    session = FakeSession(None, [])
    app.dependency_overrides[get_db] = lambda: session
    try:
        with TestClient(app) as client:
            response = client.get(f"/api/v1/properties/{uuid4()}/geojson")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 401
