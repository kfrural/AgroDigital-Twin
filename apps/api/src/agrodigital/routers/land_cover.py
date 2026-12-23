"""Endpoint de classificação de cobertura e uso do solo.

Dados de observação: nunca afirmam diagnóstico, produtividade ou regularização.
"""
from __future__ import annotations

from pathlib import Path
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from agrodigital.config import get_settings
from agrodigital.db import get_db
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.properties import get_owned_property
from agrodigital.schemas import (
    LandCoverClassifyRequest,
    LandCoverClassifyResponse,
    LandCoverClassList,
    LandCoverClassRead,
    LandCoverTrainRequest,
    LandCoverTrainResponse,
)
from agrodigital.services.land_cover import get_land_cover_classifier

router = APIRouter(prefix="/properties/{property_id}/land-cover", tags=["land-cover"])


@router.get(
    "/classes",
    response_model=LandCoverClassList,
    status_code=status.HTTP_200_OK,
)
def list_land_cover_classes() -> LandCoverClassList:
    """Lista classes de cobertura do solo disponíveis."""
    from agrodigital.services.land_cover import LAND_COVER_CLASSES
    
    classes = [
        LandCoverClassRead(
            code=code,
            name=cls.name,
            color=cls.color,
            description=cls.description,
        )
        for code, cls in sorted(LAND_COVER_CLASSES.items())
    ]
    return LandCoverClassList(root=classes)


@router.post(
    "/classify",
    response_model=LandCoverClassifyResponse,
    status_code=status.HTTP_200_OK,
)
async def classify_land_cover(
    property_id: UUID,
    payload: LandCoverClassifyRequest,
    session: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    settings = Depends(get_settings),
) -> LandCoverClassifyResponse:
    """Classifica cobertura do solo a partir de bandas Sentinel-2 reais.

    Requer rasterio para leitura/recorte dos arquivos baixados e modelo treinado
    via POST /land-cover/train. Não retorna dados simulados.
    """
    property_ = get_owned_property(property_id, session, current_user)

    if payload.end_date < payload.start_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="end_date deve ser posterior a start_date",
        )

    import importlib.util

    if importlib.util.find_spec("rasterio") is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Classificação raster indisponível: rasterio não está instalado neste ambiente. "
                "Treine o modelo com POST /land-cover/train e execute a classificação no "
                "pipeline geoespacial com leitura de bandas reais."
            ),
        )

    import numpy as np
    import rasterio
    from geoalchemy2.shape import to_shape
    from rasterio.mask import mask

    geom = to_shape(property_.geometry)  # type: ignore[arg-type]
    geometry = geom.__geo_interface__

    from agrodigital.services.stac_client import get_stac_client

    stac_client = get_stac_client(settings)
    try:
        scenes = await stac_client.search_sentinel2(
            geometry=geometry,
            start_date=payload.start_date,
            end_date=payload.end_date,
            max_cloud_cover=payload.max_cloud_cover or 20.0,
            limit=1,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    if not scenes:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Nenhuma cena Sentinel-2 disponível para o período",
        )

    scene = scenes[0]
    cache_dir = Path(settings.model_dir) / "land_cover_cache" / str(property_id) / scene.id
    bands = ["B02", "B03", "B04", "B08", "B11", "B12"]
    sentinel_data: dict[str, np.ndarray] = {}
    for band in bands:
        try:
            path = await stac_client.download_band(scene, band, str(cache_dir / f"{band}.tif"))
            with rasterio.open(path) as src:
                clipped, _ = mask(src, [geometry], crop=True, nodata=np.nan)
                sentinel_data[band] = clipped[0].astype(np.float32)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Falha ao ler banda {band}: {exc!s}",
            ) from exc

    classifier = get_land_cover_classifier(settings)
    try:
        result = classifier.predict_from_sentinel(sentinel_data=sentinel_data, geometry=geometry)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return LandCoverClassifyResponse(**result)


@router.post(
    "/train",
    response_model=LandCoverTrainResponse,
    status_code=status.HTTP_200_OK,
)
async def train_model(
    payload: LandCoverTrainRequest,
    session: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    settings = Depends(get_settings),
) -> LandCoverTrainResponse:
    """Treina modelo de classificação de cobertura do solo.

    Requer dados de treinamento com features espectrais e labels de classe.
    """
    import numpy as np
    
    X_train = np.array(payload.X_train, dtype=np.float32)
    y_train = np.array(payload.y_train, dtype=np.int32)
    
    X_val = np.array(payload.X_val, dtype=np.float32) if payload.X_val else None
    y_val = np.array(payload.y_val, dtype=np.int32) if payload.y_val else None

    classifier = get_land_cover_classifier(settings)
    metrics = classifier.train(X_train, y_train, X_val, y_val)
    classifier.save_model()

    return LandCoverTrainResponse(**metrics)