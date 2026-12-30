"""Testes de integração para endpoint POST /properties/{id}/sentinel/process-and-save."""
from __future__ import annotations

from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch
from uuid import uuid4

import numpy as np
import pytest
from fastapi.testclient import TestClient
from geoalchemy2.shape import from_shape
from shapely.geometry import box

from agrodigital.main import app
from agrodigital.db import get_db
from agrodigital.models import Property, User
from agrodigital.routers.auth import get_current_user
from agrodigital.schemas import SentinelProcessResponse


@pytest.fixture
def owner(db_session) -> User:
    user = User(
        name="Produtor sentinel process",
        email="owner@sentinel-process.simulado.local",
        password_hash="simulado",
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture
def property_(db_session, owner) -> Property:
    prop = Property(
        id=uuid4(),
        owner_id=owner.id,
        name="Fazenda Teste",
        geometry=from_shape(box(-44.0, -20.0, -43.9, -19.9), srid=4326),
        area_ha=100.0,
        perimeter_m=4000.0,
        municipality="Teste",
        state="MG",
        activities=["agricultura"],
        geometry_source="user_drawing",
        validation_status="validated",
    )
    db_session.add(prop)
    db_session.commit()
    db_session.refresh(prop)
    return prop


@pytest.fixture
def mock_sentinel_processor():
    """Mock do SentinelProcessor para evitar chamadas externas."""
    with patch("agrodigital.routers.sentinel.get_sentinel_processor") as mock_get:
        mock_processor = MagicMock()
        mock_processor.process_and_save = AsyncMock(return_value={
            "scene_id": "S2A_TEST_SCENE",
            "datetime": "2026-11-15T13:27:21+00:00",
            "cloud_cover": 5.2,
            "elements_created": [
                {"id": str(uuid4()), "category": "dense_vegetation", "area_ha": 50.0},
                {"id": str(uuid4()), "category": "grassland", "area_ha": 30.0},
                {"id": str(uuid4()), "category": "água", "area_ha": 2.0},
            ],
            "indicators_created": [
                {"code": "NDVI", "value": 0.65},
                {"code": "NDWI", "value": 0.12},
            ],
            "disclaimer": "Elementos e índices derivados de Sentinel-2; indicadores de observação, não diagnóstico.",
        })
        mock_get.return_value = mock_processor
        yield mock_processor


def test_sentinel_process_and_save_endpoint_requires_auth(mock_sentinel_processor):
    """Endpoint requer autenticação."""
    with TestClient(app) as client:
        response = client.post(
            f"/api/v1/properties/{uuid4()}/sentinel/process-and-save",
            json={"start_date": "2026-11-01T00:00:00Z", "end_date": "2026-11-30T00:00:00Z"}
        )
        assert response.status_code == 401


def test_sentinel_process_and_save_endpoint_creates_elements(
    db_session, owner, property_, mock_sentinel_processor
):
    """Testa que endpoint cria elementos e indicadores."""
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: owner
    
    try:
        with TestClient(app) as client:
            response = client.post(
                f"/api/v1/properties/{property_.id}/sentinel/process-and-save",
                json={"start_date": "2026-11-01T00:00:00Z", "end_date": "2026-11-30T00:00:00Z"}
            )
        
        assert response.status_code == 200, f"Response: {response.text}"
        data = response.json()
        
        # Verifica estrutura da resposta
        assert "scene_id" in data
        assert data["scene_id"] == "S2A_TEST_SCENE"
        assert "datetime" in data
        assert "cloud_cover" in data
        assert data["cloud_cover"] == 5.2
        assert "elements_created" in data
        assert len(data["elements_created"]) == 3
        assert "indicators_created" in data
        assert len(data["indicators_created"]) == 2
        assert "disclaimer" in data
        assert "observação" in data["disclaimer"]
        
        # Verifica categorias dos elementos
        categories = {e["category"] for e in data["elements_created"]}
        assert "dense_vegetation" in categories
        assert "grassland" in categories
        assert "água" in categories
        
        # Verifica indicadores
        indicator_codes = {i["code"] for i in data["indicators_created"]}
        assert "NDVI" in indicator_codes
        assert "NDWI" in indicator_codes
        
    finally:
        app.dependency_overrides.clear()


def test_sentinel_process_and_save_endpoint_defaults_dates(
    db_session, owner, property_, mock_sentinel_processor
):
    """Testa que endpoint usa datas padrão (últimos 30 dias) se não informadas."""
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: owner
    
    try:
        with TestClient(app) as client:
            # Sem datas no payload
            response = client.post(
                f"/api/v1/properties/{property_.id}/sentinel/process-and-save",
                json={}
            )
        
        assert response.status_code == 200
        data = response.json()
        assert "scene_id" in data
        
        # Verifica que process_and_save foi chamado com datas padrão
        mock_sentinel_processor.process_and_save.assert_called_once()
        call_args = mock_sentinel_processor.process_and_save.call_args
        assert call_args.kwargs["start_date"] is not None
        assert call_args.kwargs["end_date"] is not None
        
    finally:
        app.dependency_overrides.clear()


def test_sentinel_process_and_save_endpoint_invalid_dates(
    db_session, owner, property_, mock_sentinel_processor
):
    """Testa validação de datas inválidas."""
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: owner
    
    try:
        with TestClient(app) as client:
            # end_date anterior a start_date
            response = client.post(
                f"/api/v1/properties/{property_.id}/sentinel/process-and-save",
                json={"start_date": "2026-11-30T00:00:00Z", "end_date": "2026-11-01T00:00:00Z"}
            )
        
        assert response.status_code == 422
        assert "end_date deve ser posterior" in response.json()["detail"]
        
        # end_date no futuro
        future_date = "2030-11-30T00:00:00Z"
        response = client.post(
            f"/api/v1/properties/{property_.id}/sentinel/process-and-save",
            json={"start_date": "2026-11-01T00:00:00Z", "end_date": future_date}
        )
        
        assert response.status_code == 422
        assert "não pode ser no futuro" in response.json()["detail"]
        
    finally:
        app.dependency_overrides.clear()


def test_sentinel_process_and_save_endpoint_no_scene(
    db_session, owner, property_
):
    """Testa erro quando não há cena disponível."""
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: owner
    
    with patch("agrodigital.routers.sentinel.get_sentinel_processor") as mock_get:
        mock_processor = MagicMock()
        mock_processor.process_and_save = AsyncMock(
            side_effect=ValueError("Nenhuma cena Sentinel-2 disponível para o período")
        )
        mock_get.return_value = mock_processor
        
        try:
            with TestClient(app) as client:
                response = client.post(
                    f"/api/v1/properties/{property_.id}/sentinel/process-and-save",
                    json={"start_date": "2026-11-01T00:00:00Z", "end_date": "2026-11-30T00:00:00Z"}
                )
            
            assert response.status_code == 404
            assert "Nenhuma cena" in response.json()["detail"]
            
        finally:
            app.dependency_overrides.clear()


if __name__ == "__main__":
    pytest.main([__file__, "-v"])