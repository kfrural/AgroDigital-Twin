"""Testes de integração para importação de GeoJSON/KML."""

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from agrodigital.db import get_db
from agrodigital.main import app
from agrodigital.models import User
from agrodigital.routers.auth import get_current_user

pytestmark = pytest.mark.integration


@pytest.fixture
def owner(db_session) -> User:
    user = User(
        name="Produtor import",
        email="owner@import.simulado.local",
        password_hash="simulado",
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture
def client(db_session, owner) -> Iterator[TestClient]:
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: owner
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


class TestGeoImport:
    """Testes para POST /properties/import."""

    def test_import_geojson_polygon(self, client, owner):
        """Importa um polígono via GeoJSON FeatureCollection."""
        geojson = {
            "type": "FeatureCollection",
            "features": [{
                "type": "Feature",
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [[
                        [-44, -20], [-43.9, -20], [-43.9, -19.9], [-44, -19.9], [-44, -20]
                    ]],
                },
                "properties": {"name": "Imported Farm"}
            }]
        }
        response = client.post(
            "/api/v1/properties/import",
            json={"geojson": geojson, "name": "Test Farm"}
        )
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "Test Farm"
        assert "id" in data
        assert data["geometry_source"] == "geojson_import"

    def test_import_geojson_multipolygon(self, client, owner):
        """Importa múltiplos polígonos via GeoJSON - cria múltiplas propriedades."""
        geojson = {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "geometry": {
                    "type": "Polygon",
                    "coordinates": [[
                        [-44, -20], [-43.9, -20], [-43.9, -19.9], [-44, -19.9], [-44, -20]
                    ]],
                },
                    "properties": {"name": "Farm 1"}
                },
                {
                    "type": "Feature",
                    "geometry": {
                        "type": "Polygon",
                        "coordinates": [[
                            [-43.8, -20], [-43.7, -20], [-43.7, -19.9],
                            [-43.8, -19.9], [-43.8, -20]
                        ]],
                    },
                    "properties": {"name": "Farm 2"}
                }
            ]
        }
        response = client.post(
            "/api/v1/properties/import",
            json={"geojson": geojson, "name": "Multi Farm"}
        )
        assert response.status_code == 201
        data = response.json()
        # Quando há múltiplos polígonos, o primeiro recebe sufixo " 1"
        assert data["name"] == "Multi Farm 1"

    def test_import_kml(self, client, owner):
        """Importa um polígono via KML."""
        kml = """<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Placemark>
    <name>KML Farm</name>
    <Polygon>
      <outerBoundaryIs>
        <LinearRing>
          <coordinates>-44,-20 -43.9,-20 -43.9,-19.9 -44,-19.9 -44,-20</coordinates>
        </LinearRing>
      </outerBoundaryIs>
    </Polygon>
  </Placemark>
</kml>"""
        response = client.post(
            "/api/v1/properties/import",
            json={"kml": kml, "name": "KML Farm"}
        )
        assert response.status_code == 201
        data = response.json()
        assert data["name"] == "KML Farm"
        assert data["geometry_source"] == "kml_import"

    def test_import_rejects_both_geojson_and_kml(self, client, owner):
        """Rejeita quando tanto geojson quanto kml são fornecidos."""
        geojson = {"type": "FeatureCollection", "features": []}
        kml = "<kml></kml>"
        response = client.post(
            "/api/v1/properties/import",
            json={"geojson": geojson, "kml": kml, "name": "Test"}
        )
        assert response.status_code == 422

    def test_import_rejects_neither_geojson_nor_kml(self, client, owner):
        """Rejeita quando nem geojson nem kml são fornecidos."""
        response = client.post(
            "/api/v1/properties/import",
            json={"name": "Test"}
        )
        assert response.status_code == 422

    def test_import_rejects_invalid_geojson(self, client, owner):
        """Rejeita GeoJSON com geometria inválida."""
        geojson = {
            "type": "FeatureCollection",
            "features": [{
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [-44, -20]},
                "properties": {}
            }]
        }
        response = client.post(
            "/api/v1/properties/import",
            json={"geojson": geojson, "name": "Test"}
        )
        assert response.status_code == 422

    def test_import_rejects_empty_geojson(self, client, owner):
        """Rejeita GeoJSON sem features."""
        geojson = {"type": "FeatureCollection", "features": []}
        response = client.post(
            "/api/v1/properties/import",
            json={"geojson": geojson, "name": "Test"}
        )
        assert response.status_code == 422

    def test_import_rejects_geometry_outside_brazil(self, client, owner):
        """Rejeita geometria fora dos limites aproximados do Brasil com mensagem clara."""
        geojson = {
            "type": "Polygon",
            "coordinates": [[[10, 40], [10.1, 40], [10.1, 40.1], [10, 40.1], [10, 40]]],
        }
        response = client.post(
            "/api/v1/properties/import",
            json={"geojson": geojson, "name": "Fora do Brasil"}
        )
        assert response.status_code == 422
        assert "Brasil" in response.json()["detail"]

    def test_import_rejects_self_intersecting_polygon(self, client, owner):
        """Rejeita polígono com auto-intersecção."""
        geojson = {
            "type": "Polygon",
            "coordinates": [[[-44, -20], [-43.8, -19.8], [-43.8, -20.2], [-44, -19.8], [-44, -20]]],
        }
        response = client.post(
            "/api/v1/properties/import",
            json={"geojson": geojson, "name": "Inválido"}
        )
        assert response.status_code == 422