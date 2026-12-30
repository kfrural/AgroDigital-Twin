"""Endpoint de ingestão Sentinel-2 via STAC.

Ingestão real de cenas Sentinel-2 via STAC API (Planetary Computer / Copernicus).
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from agrodigital.config import get_settings
from agrodigital.db import get_db
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.properties import get_owned_property
from agrodigital.schemas import (
    SentinelIngestRequest,
    SentinelIngestResponse,
    SentinelProcessRequest,
    SentinelProcessResponse,
    SentinelSceneList,
    SentinelSceneRead,
)
from agrodigital.services.sentinel_processor import get_sentinel_processor
from agrodigital.services.stac_client import get_sentinel_processor as get_legacy_sentinel_processor

router = APIRouter(prefix="/properties/{property_id}/sentinel", tags=["sentinel"])


@router.post(
    "/ingest",
    response_model=SentinelIngestResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def ingest_sentinel_scene(
    property_id: UUID,
    payload: SentinelIngestRequest,
    session: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    settings = Depends(get_settings),
) -> SentinelIngestResponse:
    """Ingere uma cena Sentinel-2 para a propriedade via STAC.

    Busca a melhor cena disponível no período, baixa as bandas necessárias
    e processa índices espectrais (NDVI, NDWI).
    """
    property_ = get_owned_property(property_id, session, current_user)

    # Validação de datas
    if payload.end_date < payload.start_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="end_date deve ser posterior a start_date",
        )
    if payload.end_date > datetime.now(timezone.utc) + timedelta(days=1):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="end_date não pode ser no futuro",
        )

    # Geometria da propriedade
    from geoalchemy2.shape import to_shape
    geom = to_shape(property_.geometry)  # type: ignore[arg-type]
    geometry = geom.__geo_interface__

    # Processa cena Sentinel-2 (legacy - apenas download de bandas)
    legacy_processor = get_legacy_sentinel_processor(settings)
    try:
        result = await legacy_processor.process_property_scene(
            property_id=property_.id,
            geometry=geometry,
            start_date=payload.start_date,
            end_date=payload.end_date,
        )

        if not result["band_paths"]:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Nenhuma banda Sentinel-2 pôde ser baixada: {result.get('errors', {})}",
            )

        return SentinelIngestResponse(
            scene_id=result["scene_id"],
            datetime=result["datetime"],
            cloud_cover=result["cloud_cover"],
            band_paths=result["band_paths"],
            clipped=bool(result.get("clipped", False)),
            errors=result.get("errors", {}),
            message=(
                "Bandas Sentinel-2 baixadas em cache local sem recorte raster. "
                "O cálculo de NDVI/NDWI a partir destas bandas depende do pipeline "
                "com leitura raster (rasterio) e não foi executado automaticamente."
            ),
        )

    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(e),
        ) from e
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Erro ao ingerir cena Sentinel-2: {e!s}",
        ) from e


@router.get(
    "/search",
    response_model=SentinelSceneList,
    status_code=status.HTTP_200_OK,
)
async def search_sentinel_scenes(
    property_id: UUID,
    start_date: datetime = Query(...),
    end_date: datetime = Query(...),
    max_cloud_cover: float = Query(default=20.0, ge=0, le=100),
    limit: int = Query(default=10, ge=1, le=50),
    session: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    settings=Depends(get_settings),
) -> SentinelSceneList:
    """Busca cenas Sentinel-2 disponíveis para a propriedade (sem download)."""
    property_ = get_owned_property(property_id, session, current_user)
    if end_date < start_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="end_date deve ser posterior a start_date",
        )

    from geoalchemy2.shape import to_shape
    geom = to_shape(property_.geometry)  # type: ignore[arg-type]
    geometry = geom.__geo_interface__

    from agrodigital.services.stac_client import get_stac_client
    stac_client = get_stac_client(settings)

    try:
        scenes = await stac_client.search_sentinel2(
            geometry=geometry,
            start_date=start_date,
            end_date=end_date,
            max_cloud_cover=max_cloud_cover,
            limit=limit,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    scenes_read = [
        SentinelSceneRead(
            id=scene.id,
            datetime=scene.datetime.isoformat(),
            cloud_cover=scene.cloud_cover,
            geometry=scene.geometry,
            available_bands=list(scene.assets.keys()),
        )
        for scene in scenes
    ]

    return SentinelSceneList(root=scenes_read)


@router.post(
    "/process-and-save",
    response_model=SentinelProcessResponse,
    status_code=status.HTTP_200_OK,
)
async def process_and_save_sentinel(
    property_id: UUID,
    payload: SentinelProcessRequest,
    session: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    settings=Depends(get_settings),
) -> SentinelProcessResponse:
    """Processa cena Sentinel-2 completa: download, recorte, índices, vetorização água, classificação cobertura.
    
    Persiste TerritoryElements (água, vegetação, agricultura, pastagem, solo exposto, construções)
    e Indicators (NDVI, NDWI) com validation_status=pending_confirmation.
    """
    property_ = get_owned_property(property_id, session, current_user)
    
    # Validação de datas
    if payload.end_date is not None and payload.start_date is not None:
        if payload.end_date < payload.start_date:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="end_date deve ser posterior a start_date",
            )
    if payload.end_date is not None and payload.end_date > datetime.now(timezone.utc) + timedelta(days=1):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="end_date não pode ser no futuro",
        )
    
    # Geometria da propriedade
    from geoalchemy2.shape import to_shape
    geom = to_shape(property_.geometry)  # type: ignore[arg-type]
    geometry = geom.__geo_interface__
    
    # Defaults: últimos 30 dias
    end = payload.end_date or datetime.now(timezone.utc)
    start = payload.start_date or (end - timedelta(days=30))
    
    # Processa cena Sentinel-2 completa
    processor = get_sentinel_processor(settings)
    try:
        result = await processor.process_and_save(
            property_id=property_.id,
            geometry=geometry,
            start_date=start,
            end_date=end,
            session=session,
            current_user=current_user,
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(e),
        ) from e
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Erro ao processar cena Sentinel-2: {e!s}",
        ) from e
    
    return SentinelProcessResponse(**result)