"""Processador Sentinel-2 end-to-end: download, recorte, índices, vetorização, classificação."""
from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from uuid import UUID

import numpy as np
import rasterio
from affine import Affine
from rasterio.mask import mask
from shapely.geometry import shape
from shapely.ops import transform as shapely_transform, unary_union
from sqlalchemy.orm import Session

from agrodigital.config import Settings
from agrodigital.models import Indicator, TerritoryElement
from agrodigital.services.data_sources import get_or_create_data_source
from agrodigital.services.geometry import vectorize_water_from_ndwi
from agrodigital.services.indices import ndvi, ndwi
from agrodigital.services.land_cover import LandCoverClassifier
from agrodigital.services.stac_client import StacClient, SentinelScene


class SentinelProcessor:
    """Processador completo de cenas Sentinel-2 para uma propriedade."""

    def __init__(self, settings: Settings):
        self.settings = settings
        self.stac_client = StacClient(settings)
        self.land_cover = LandCoverClassifier(settings)

    async def process_and_save(
        self,
        property_id: UUID,
        geometry: dict[str, Any],
        start_date: datetime,
        end_date: datetime,
        session: Session,
        current_user,
    ) -> dict[str, Any]:
        """Processa cena Sentinel-2 completa e persiste resultados.
        
        Fluxo:
        1. Busca melhor cena (menor cloud_cover)
        2. Download bandas necessárias
        3. Recorte raster pela geometria da propriedade
        4. Calcula NDVI + NDWI (zonal mean)
        5. Salva Indicators
        6. Vetorização água (NDWI > threshold)
        7. Classificação cobertura do solo
        8. Persiste TerritoryElements
        """
        # 1. Busca melhor cena
        scenes = await self.stac_client.search_sentinel2(
            geometry=geometry,
            start_date=start_date,
            end_date=end_date,
            max_cloud_cover=self.settings.sentinel_max_cloud_cover,
            limit=1,
        )
        if not scenes:
            raise ValueError("Nenhuma cena Sentinel-2 disponível para o período")
        scene: SentinelScene = scenes[0]

        # 2. Download bandas necessárias
        cache_dir = Path(self.settings.model_dir) / "sentinel_cache" / str(property_id) / scene.id
        bands = ["B02", "B03", "B04", "B08", "B11", "B12"]
        band_arrays: dict[str, np.ndarray] = {}
        transform: Affine | None = None
        
        for band in bands:
            try:
                path = await self.stac_client.download_band(
                    scene, band, str(cache_dir / f"{band}.tif")
                )
                with rasterio.open(path) as src:
                    clipped, transform = mask(src, [geometry], crop=True, nodata=np.nan)
                    band_arrays[band] = clipped[0].astype(np.float32)
            except Exception as exc:
                raise RuntimeError(f"Falha ao processar banda {band}: {exc}") from exc
        
        if transform is None:
            raise RuntimeError("Falha ao obter transform do raster recortado")

        # 3. NDVI + NDWI (zonal mean)
        ndvi_arr = ndvi(band_arrays["B04"], band_arrays["B08"])
        ndwi_arr = ndwi(band_arrays["B03"], band_arrays["B08"])
        ndvi_mean = float(np.nanmean(ndvi_arr))
        ndwi_mean = float(np.nanmean(ndwi_arr))

        # 4. Salva Indicators
        source = get_or_create_data_source(
            session,
            name="Sentinel-2",
            source_type="satellite",
            license_="Copernicus Sentinel data",
            acquired_at=scene.datetime,
            version="2026.12",
            metadata_={
                "scene_id": scene.id,
                "cloud_cover": scene.cloud_cover,
                "processing_version": "2026.12-sentinel-processor-v1",
            },
        )
        
        indicators_created = []
        for code, value, arr in [("NDVI", ndvi_mean, ndvi_arr), ("NDWI", ndwi_mean, ndwi_arr)]:
            if not np.isnan(value):
                ind = Indicator(
                    property_id=property_id,
                    source_id=source.id,
                    code=code,
                    value=value,
                    unit="ratio",
                    period_start=scene.datetime,
                    period_end=None,
                    method=f"{code}_sentinel2_zonal_mean",
                    validation_status="pending",
                    created_by=current_user.id,
                )
                session.add(ind)
                indicators_created.append({"code": code, "value": value})

        # 5. Vetorização água (NDWI > threshold)
        water_polys = vectorize_water_from_ndwi(
            ndwi_arr,
            transform,
            "EPSG:4326",
            threshold=self.settings.ndwi_water_threshold,
            min_area_ha=0.01,
        )
        water_elements = []
        for poly in water_polys:
            elem = TerritoryElement(
                property_id=property_id,
                category="água",
                geometry=poly.__geo_interface__,
                attributes={
                    "simulated": False,
                    "source": "sentinel2_ndwi",
                    "confidence": 0.7,
                    "cloud_cover_percent": scene.cloud_cover,
                },
                confidence=0.7,
                detection_method="sentinel2_ndwi_vectorization",
                observed_at=scene.datetime,
                validation_status="pending_confirmation",
                created_by=current_user.id,
            )
            session.add(elem)
            water_elements.append(elem)

        # 6. Classificação cobertura do solo
        sentinel_data_for_clf = {
            b: band_arrays[b] for b in ["B02", "B03", "B04", "B08", "B11", "B12"]
        }
        clf_result = self.land_cover.predict_from_sentinel(
            sentinel_data=sentinel_data_for_clf,
            geometry=geometry,
        )
        cover_elements = []
        for cls in clf_result.get("classes", []):
            # Converte GeoJSON dict para geometry do PostGIS
            geom_dict = cls["polygon"]
            elem = TerritoryElement(
                property_id=property_id,
                category=cls["code"],
                geometry=geom_dict,
                attributes={
                    "simulated": False,
                    "source": "sentinel2_landcover",
                    "confidence": cls["confidence"],
                    "cloud_cover_percent": scene.cloud_cover,
                },
                confidence=cls["confidence"],
                detection_method="sentinel2_landcover_classification",
                observed_at=scene.datetime,
                validation_status="pending_confirmation",
                created_by=current_user.id,
            )
            session.add(elem)
            cover_elements.append(elem)

        session.commit()

        return {
            "scene_id": scene.id,
            "datetime": scene.datetime.isoformat(),
            "cloud_cover": scene.cloud_cover,
            "elements_created": [
                {"id": str(e.id), "category": e.category, "area_ha": float(getattr(e, 'area_ha', 0) or 0)}
                for e in water_elements + cover_elements
            ],
            "indicators_created": indicators_created,
            "disclaimer": (
                "Elementos e índices derivados de Sentinel-2; indicadores de observação, "
                "não diagnóstico agronômico, laudo técnico, estimativa de produtividade, "
                "rutina sanitária ou regularização ambiental."
            ),
        }


def get_sentinel_processor(settings: Settings) -> SentinelProcessor:
    """Factory para SentinelProcessor."""
    return SentinelProcessor(settings)