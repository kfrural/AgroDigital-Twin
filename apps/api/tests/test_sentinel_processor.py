"""Testes para SentinelProcessor end-to-end."""
from __future__ import annotations

from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch
from uuid import uuid4

import numpy as np
import pytest
import rasterio
from affine import Affine
from rasterio.io import MemoryFile

from agrodigital.config import Settings
from agrodigital.services.sentinel_processor import SentinelProcessor
from agrodigital.services.stac_client import SentinelScene


def create_fake_geotiff(band_arrays: dict[str, np.ndarray], transform: Affine, crs: str = "EPSG:4326") -> bytes:
    """Cria um GeoTIFF em memória com múltiplas bandas."""
    h, w = list(band_arrays.values())[0].shape
    profile = {
        "driver": "GTiff",
        "height": h,
        "width": w,
        "count": len(band_arrays),
        "dtype": "float32",
        "crs": crs,
        "transform": transform,
        "nodata": np.nan,
    }
    
    with MemoryFile() as memfile:
        with memfile.open(**profile) as dst:
            for i, (band_name, arr) in enumerate(band_arrays.items(), 1):
                dst.write(arr.astype(np.float32), i)
                dst.set_band_description(i, band_name)
        return memfile.read()


@pytest.fixture
def mock_sentinel_scene():
    """Cena Sentinel-2 simulada."""
    return SentinelScene(
        id="S2A_MSIL2A_20261115T132721_N0509_R128_T23KLP_20261115T153211",
        datetime=datetime(2026, 11, 15, 13, 27, 21, tzinfo=timezone.utc),
        geometry={
            "type": "Polygon",
            "coordinates": [[[-44, -20], [-43.9, -20], [-43.9, -19.9], [-44, -19.9], [-44, -20]]]
        },
        cloud_cover=5.2,
        assets={
            "B02": "https://example.com/B02.tif",
            "B03": "https://example.com/B03.tif",
            "B04": "https://example.com/B04.tif",
            "B08": "https://example.com/B08.tif",
            "B11": "https://example.com/B11.tif",
            "B12": "https://example.com/B12.tif",
            "SCL": "https://example.com/SCL.tif",
        },
        metadata={},
    )


@pytest.fixture
def sample_geometry():
    """Geometria de propriedade de teste."""
    return {
        "type": "Polygon",
        "coordinates": [[[-44.0, -20.0], [-43.9, -20.0], [-43.9, -19.9], [-44.0, -19.9], [-44.0, -20.0]]]
    }


@pytest.fixture
def band_arrays_vegetation(sample_geometry):
    """Arrays de banda simulando vegetação densa (alto NIR)."""
    h, w = 1200, 1200  # Cobre 0.12 graus ~= 13km em 0.0001 graus/pixel
    # Transform centrado na geometria (-44.0 a -43.9, -20.0 a -19.9)
    # Origem no canto superior esquerdo do raster
    transform = Affine.translation(-44.06, -19.94) * Affine.scale(0.0001, -0.0001)
    
    # Vegetação densa: B04(red) baixo, B08(nir) alto
    return {
        "B02": np.full((h, w), 0.05, dtype=np.float32),   # blue
        "B03": np.full((h, w), 0.07, dtype=np.float32),   # green
        "B04": np.full((h, w), 0.05, dtype=np.float32),   # red
        "B08": np.full((h, w), 0.45, dtype=np.float32),   # nir - alto para vegetação
        "B11": np.full((h, w), 0.15, dtype=np.float32),   # swir1
        "B12": np.full((h, w), 0.10, dtype=np.float32),   # swir2
        "SCL": np.full((h, w), 4, dtype=np.uint8),        # vegetation class
    }, transform


class TestSentinelProcessor:
    """Testes do processador Sentinel end-to-end."""

    @pytest.mark.asyncio
    async def test_process_and_save_creates_elements_and_indicators(
        self, mock_sentinel_scene, sample_geometry, band_arrays_vegetation
    ):
        """Testa que process_and_save cria Indicators e TerritoryElements."""
        from unittest.mock import AsyncMock, MagicMock
        from sqlalchemy.orm import Session
        
        band_arrays, transform = band_arrays_vegetation
        settings = Settings()
        processor = SentinelProcessor(settings)
        
        # Mock do StacClient
        processor.stac_client.search_sentinel2 = AsyncMock(return_value=[mock_sentinel_scene])
        
        # Mock do download_band para retornar GeoTIFFs em memória
        import os
        async def mock_download_band(scene, band, output_path):
            arr = band_arrays[band]
            os.makedirs(os.path.dirname(output_path), exist_ok=True)
            with MemoryFile(create_fake_geotiff({band: arr}, transform)) as memfile:
                with open(output_path, "wb") as f:
                    f.write(memfile.read())
            return output_path
        
        processor.stac_client.download_band = mock_download_band
        
        # Mock da sessão do banco
        mock_session = MagicMock(spec=Session)
        added_objects = []
        
        def mock_add(obj):
            added_objects.append(obj)
        
        mock_session.add = mock_add
        mock_session.commit = MagicMock()
        
        # Mock do usuário
        mock_user = MagicMock()
        mock_user.id = uuid4()
        
        # Mock get_or_create_data_source
        with patch("agrodigital.services.sentinel_processor.get_or_create_data_source") as mock_get_source:
            mock_source = MagicMock()
            mock_source.id = uuid4()
            mock_get_source.return_value = mock_source
            
            # Mock from_shape (importado de geoalchemy2.shape)
            with patch("geoalchemy2.shape.from_shape") as mock_from_shape:
                mock_from_shape.return_value = "MOCK_GEOMETRY"
                
                # Executa
                result = await processor.process_and_save(
                    property_id=uuid4(),
                    geometry=sample_geometry,
                    start_date=datetime(2026, 11, 1, tzinfo=timezone.utc),
                    end_date=datetime(2026, 11, 30, tzinfo=timezone.utc),
                    session=mock_session,
                    current_user=mock_user,
                )
        
        # Verificações
        assert "scene_id" in result
        assert result["scene_id"] == mock_sentinel_scene.id
        assert "elements_created" in result
        assert "indicators_created" in result
        assert "disclaimer" in result
        
        # Verifica que Indicators foram criados (NDVI e NDWI)
        indicators_created = [o for o in added_objects if o.__class__.__name__ == "Indicator"]
        assert len(indicators_created) >= 1  # Pelo menos NDVI
        
        # Verifica que TerritoryElements foram criados
        elements_created = [o for o in added_objects if o.__class__.__name__ == "TerritoryElement"]
        assert len(elements_created) >= 1  # Pelo menos vegetação densa
        
        # Verifica session.commit chamado
        mock_session.commit.assert_called()

    @pytest.mark.asyncio
    async def test_process_and_save_raises_on_no_scene(self, sample_geometry):
        """Testa erro quando não há cena disponível."""
        settings = Settings()
        processor = SentinelProcessor(settings)
        processor.stac_client.search_sentinel2 = AsyncMock(return_value=[])
        
        mock_session = MagicMock()
        mock_user = MagicMock()
        mock_user.id = uuid4()
        
        with pytest.raises(ValueError, match="Nenhuma cena Sentinel-2 disponível"):
            await processor.process_and_save(
                property_id=uuid4(),
                geometry=sample_geometry,
                start_date=datetime(2026, 11, 1, tzinfo=timezone.utc),
                end_date=datetime(2026, 11, 30, tzinfo=timezone.utc),
                session=mock_session,
                current_user=mock_user,
            )


if __name__ == "__main__":
    pytest.main([__file__, "-v"])