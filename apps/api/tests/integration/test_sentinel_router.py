"""Testes do router de ingestão Sentinel-2 (integração)."""

from collections.abc import Iterator
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, patch
from uuid import uuid4

import pytest
from fastapi import status
from fastapi.testclient import TestClient
from geoalchemy2.shape import from_shape
from shapely.geometry import box, mapping

from agrodigital.db import get_db
from agrodigital.main import app
from agrodigital.models import Property, User
from agrodigital.routers.auth import get_current_user
from agrodigital.schemas import SentinelIngestRequest, SentinelSceneList, SentinelSceneRead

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
        name="Produtor sentinel",
        email="owner@sentinel.simulado.local",
        password_hash="simulado",
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture
def property_(db_session, owner) -> Property:
    from decimal import Decimal
    prop = Property(
        name="Fazenda Sentinel",
        geometry=from_shape(box(-43.9400, -19.9200, -43.9300, -19.9100), srid=4326),
        owner_id=owner.id,
        municipality="Viçosa",
        state="MG",
        fiscal_module_ha=22.0,
        area_ha=Decimal("100.0000"),
        perimeter_m=Decimal("4000.00"),
    )
    db_session.add(prop)
    db_session.commit()
    db_session.refresh(prop)
    return prop


@pytest.fixture
def client(db_session, owner) -> Iterator[TestClient]:
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: owner
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


class TestSentinelSearch:
    """Testes para GET /properties/{property_id}/sentinel/search."""

    @patch("agrodigital.services.stac_client.get_stac_client")
    def test_search_returns_scene_list(
        self, mock_get_stac_client, client, property_
    ):
        """Busca cenas Sentinel-2 disponíveis sem download."""
        mock_stac = AsyncMock()
        mock_scene = type("Scene", (), {
            "id": "S2A_MSIL2A_20261101T133031_N0500_R116_T23KLP_20261101T153031",
            "datetime": datetime(2026, 11, 1, 13, 30, 31, tzinfo=timezone.utc),
            "cloud_cover": 10.5,
            "geometry": {"type": "Polygon", "coordinates": []},
            "assets": {"B02": "http://example.com/B02.tif", "B03": "http://example.com/B03.tif"},
        })()
        mock_stac.search_sentinel2.return_value = [mock_scene]
        mock_get_stac_client.return_value = mock_stac

        start = datetime.now(timezone.utc) - timedelta(days=30)
        end = datetime.now(timezone.utc)
        resp = client.get(
            f"/api/v1/properties/{property_.id}/sentinel/search",
            params={
                "start_date": start.isoformat(),
                "end_date": end.isoformat(),
                "max_cloud_cover": 20.0,
                "limit": 10,
            },
        )

        assert resp.status_code == status.HTTP_200_OK
        data = resp.json()
        # SentinelSceneList é RootModel[list[SentinelSceneRead]], serializa como lista direta
        assert isinstance(data, list)
        assert len(data) == 1
        assert data[0]["id"] == mock_scene.id
        assert data[0]["cloud_cover"] == 10.5

    def test_search_rejects_invalid_date_range(self, client, property_):
        """Rejeita end_date anterior a start_date."""
        start = datetime.now(timezone.utc)
        end = start - timedelta(days=1)
        resp = client.get(
            f"/api/v1/properties/{property_.id}/sentinel/search",
            params={
                "start_date": start.isoformat(),
                "end_date": end.isoformat(),
            },
        )
        assert resp.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY


class TestSentinelIngest:
    """Testes para POST /properties/{property_id}/sentinel/ingest."""

    @patch("agrodigital.routers.sentinel.get_sentinel_processor")
    def test_ingest_returns_accepted(
        self, mock_get_processor, client, property_
    ):
        """Ingestão aceita retorna 202 com scene_id e band_paths."""
        mock_processor = AsyncMock()
        mock_processor.process_property_scene.return_value = {
            "scene_id": "S2A_TEST_SCENE",
            "datetime": "2026-11-01T13:30:31+00:00",
            "cloud_cover": 5.0,
            "band_paths": {"B02": "/tmp/B02.tif", "B03": "/tmp/B03.tif", "B04": "/tmp/B04.tif", "B08": "/tmp/B08.tif"},
            "clipped": False,
            "errors": {},
        }
        mock_get_processor.return_value = mock_processor

        start = datetime.now(timezone.utc) - timedelta(days=30)
        end = datetime.now(timezone.utc)
        payload = SentinelIngestRequest(start_date=start, end_date=end).model_dump(mode="json")
        resp = client.post(
            f"/api/v1/properties/{property_.id}/sentinel/ingest",
            json=payload,
        )

        assert resp.status_code == status.HTTP_202_ACCEPTED
        data = resp.json()
        assert data["scene_id"] == "S2A_TEST_SCENE"
        assert "band_paths" in data
        assert "B02" in data["band_paths"]

    @patch("agrodigital.routers.sentinel.get_sentinel_processor")
    def test_ingest_no_scenes_returns_404(
        self, mock_get_processor, client, property_
    ):
        """Retorna 404 quando não há cenas disponíveis."""
        mock_processor = AsyncMock()
        mock_processor.process_property_scene.side_effect = ValueError("Nenhuma cena Sentinel-2 disponível")
        mock_get_processor.return_value = mock_processor

        start = datetime.now(timezone.utc) - timedelta(days=30)
        end = datetime.now(timezone.utc)
        payload = SentinelIngestRequest(start_date=start, end_date=end).model_dump(mode="json")
        resp = client.post(
            f"/api/v1/properties/{property_.id}/sentinel/ingest",
            json=payload,
        )

        assert resp.status_code == status.HTTP_404_NOT_FOUND

    def test_ingest_rejects_future_end_date(self, client, property_):
        """Rejeita end_date no futuro."""
        start = datetime.now(timezone.utc) - timedelta(days=30)
        end = datetime.now(timezone.utc) + timedelta(days=2)
        payload = SentinelIngestRequest(start_date=start, end_date=end).model_dump(mode="json")
        resp = client.post(
            f"/api/v1/properties/{property_.id}/sentinel/ingest",
            json=payload,
        )
        assert resp.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY


class TestLandCoverClasses:
    """Testes para GET /properties/{property_id}/land-cover/classes."""

    def test_list_classes_returns_known_classes(self, client, property_):
        """Lista classes de cobertura do solo (MapBiomas)."""
        resp = client.get(
            f"/api/v1/properties/{property_.id}/land-cover/classes",
        )
        assert resp.status_code == status.HTTP_200_OK
        data = resp.json()
        # LandCoverClassList é RootModel[list[LandCoverClassRead]], serializa como lista direta
        assert isinstance(data, list)
        classes = data
        assert len(classes) > 10
        # Verifica algumas classes conhecidas
        codes = {c["code"] for c in classes}
        assert 12 in codes  # Pastagem
        assert 14 in codes  # Agricultura
        assert 20 in codes  # Corpo d'água
        for c in classes:
            assert "name" in c
            assert "color" in c
            assert "description" in c


class TestLandCoverClassify:
    """Testes para POST /properties/{property_id}/land-cover/classify."""

    @patch("agrodigital.services.land_cover.get_land_cover_classifier")
    @patch("agrodigital.services.stac_client.get_stac_client")
    def test_classify_returns_503_without_rasterio(
        self, mock_get_stac, mock_get_classifier, client, property_
    ):
        """Retorna 503 quando rasterio não está disponível."""
        import importlib.util
        if importlib.util.find_spec("rasterio") is not None:
            pytest.skip("rasterio instalado - teste de 503 não aplicável")

        mock_stac = AsyncMock()
        mock_scene = type("Scene", (), {
            "id": "S2A_TEST",
            "assets": {"B02": "http://example.com/B02.tif"},
        })()
        mock_stac.search_sentinel2.return_value = [mock_scene]
        mock_get_stac.return_value = mock_stac

        mock_classifier = AsyncMock()
        mock_get_classifier.return_value = mock_classifier

        start = datetime.now(timezone.utc) - timedelta(days=30)
        end = datetime.now(timezone.utc)
        payload = {
            "property_id": str(property_.id),
            "start_date": start.isoformat(),
            "end_date": end.isoformat(),
            "max_cloud_cover": 20.0,
        }
        resp = client.post(
            f"/api/v1/properties/{property_.id}/land-cover/classify",
            json=payload,
        )
        # Se rasterio não instalado, deve retornar 503
        assert resp.status_code == status.HTTP_503_SERVICE_UNAVAILABLE
        assert "rasterio" in resp.json()["detail"].lower()

    @patch("agrodigital.services.land_cover.get_land_cover_classifier")
    @patch("agrodigital.services.stac_client.get_stac_client")
    def test_classify_returns_409_without_trained_model(
        self, mock_get_stac, mock_get_classifier, client, property_
    ):
        """Retorna 409 quando modelo não treinado (se rasterio disponível)."""
        import importlib.util
        # Verifica se rasterio está instalado E funcional
        rasterio_available = False
        if importlib.util.find_spec("rasterio") is not None:
            try:
                import rasterio
                rasterio_available = True
            except ImportError:
                pass
        if not rasterio_available:
            pytest.skip("rasterio não instalado ou não funcional - teste de 409 não aplicável")

        mock_stac = AsyncMock()
        mock_scene = type("Scene", (), {
            "id": "S2A_TEST",
            "assets": {"B02": "http://example.com/B02.tif", "B03": "http://example.com/B03.tif",
                       "B04": "http://example.com/B04.tif", "B08": "http://example.com/B08.tif",
                       "B11": "http://example.com/B11.tif", "B12": "http://example.com/B12.tif"},
        })()
        mock_stac.search_sentinel2.return_value = [mock_scene]
        mock_get_stac.return_value = mock_stac

        # Classificador sem modelo treinado
        from agrodigital.services.land_cover import LandCoverClassifier
        mock_classifier = LandCoverClassifier.__new__(LandCoverClassifier)
        mock_classifier.is_trained_model = False
        mock_classifier.classes = [1, 3, 4, 5, 9, 12, 14, 15, 18, 19, 20, 25, 33, 36, 48]
        mock_get_classifier.return_value = mock_classifier

        start = datetime.now(timezone.utc) - timedelta(days=30)
        end = datetime.now(timezone.utc)
        payload = {
            "property_id": str(property_.id),
            "start_date": start.isoformat(),
            "end_date": end.isoformat(),
            "max_cloud_cover": 20.0,
        }
        resp = client.post(
            f"/api/v1/properties/{property_.id}/land-cover/classify",
            json=payload,
        )
        assert resp.status_code == status.HTTP_409_CONFLICT
        assert "não treinado" in resp.json()["detail"].lower()

    def test_classify_rejects_invalid_date_range(self, client, property_):
        """Rejeita end_date anterior a start_date."""
        start = datetime.now(timezone.utc)
        end = start - timedelta(days=1)
        payload = {
            "property_id": str(property_.id),
            "start_date": start.isoformat(),
            "end_date": end.isoformat(),
        }
        resp = client.post(
            f"/api/v1/properties/{property_.id}/land-cover/classify",
            json=payload,
        )
        assert resp.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY