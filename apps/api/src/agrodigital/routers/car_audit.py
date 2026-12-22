"""Endpoint de auditoria automática de CAR (Cadastro Ambiental Rural).

Compara declarações do CAR com dados de satélite (MapBiomas, PRODES/DETER, Sentinel-2).
Indicadores de observação: nunca afirmam diagnóstico, laudo ou regularização.
"""
from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from agrodigital.config import get_settings
from agrodigital.db import get_db
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.properties import get_owned_property
from agrodigital.schemas import (
    CarAuditDivergence,
    CarAuditReport,
    CarAuditRequest,
)
from agrodigital.services.car_audit import get_car_audit_service

router = APIRouter(prefix="/properties/{property_id}/car-audit", tags=["car-audit"])


@router.post(
    "",
    response_model=CarAuditReport,
    status_code=status.HTTP_202_ACCEPTED,
)
async def run_car_audit(
    property_id: UUID,
    payload: CarAuditRequest,
    session: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    settings = Depends(get_settings),
) -> CarAuditReport:
    """Executa auditoria completa do CAR para uma propriedade.

    Compara geometrias declaradas no CAR (APP, RL, uso) com:
    - Hidrografia IBGE (buffers APP)
    - Módulo fiscal / % RL
    - PRODES/DETER (desmatamento)
    - MapBiomas (mudança de cobertura)
    - Sentinel-2 NDVI/NDWI (vegetação/água)

    Retorna laudo com divergências, mapas e recomendações.
    """
    
    get_owned_property(property_id, session, current_user)
    
    audit_service = get_car_audit_service(session, settings)
    
    # Executa auditoria (síncrono por enquanto)
    report = audit_service.audit_property(
        property_id=property_id,
        car_geometry=payload.car_geometry,
        car_app_geometry=payload.car_app_geometry,
        car_rl_geometry=payload.car_rl_geometry,
        declared_rl_percentage=payload.declared_rl_percentage,
        car_number=payload.car_number,
    )
    
    # Converte dataclass do service para modelo Pydantic do schema
    return CarAuditReport(
        property_id=report.property_id,
        property_name=report.property_name,
        car_number=report.car_number,
        generated_at=report.generated_at,
        overall_status=(
            report.overall_status.value
            if hasattr(report.overall_status, 'value')
            else report.overall_status
        ),
        total_divergences=report.total_divergences,
        divergences=[
            CarAuditDivergence(
                type=d.type.value if hasattr(d.type, 'value') else d.type,
                status=d.status.value if hasattr(d.status, 'value') else d.status,
                title=d.title,
                description=d.description,
                declared_value=d.declared_value,
                observed_value=d.observed_value,
                difference_pct=d.difference_pct,
                geometry=d.geometry,
                evidence=d.evidence,
                confidence=d.confidence,
                detected_at=d.detected_at,
                data_sources=d.data_sources,
            )
            for d in report.divergences
        ],
        summary=report.summary,
        methodology=report.methodology,
        data_sources=report.data_sources,
        disclaimer=report.disclaimer,
    )


@router.get(
    "/report",
    status_code=status.HTTP_200_OK,
)
async def get_car_audit_report(
    property_id: UUID,
    session: Session = Depends(get_db),
    current_user = Depends(get_current_user),
) -> dict:
    """Retorna último relatório de auditoria CAR da propriedade."""
    get_owned_property(property_id, session, current_user)
    
    # TODO: Buscar relatório salvo no banco
    # Por enquanto retorna vazio
    return {
        "message": "Nenhum relatório de auditoria encontrado. Execute POST /car-audit para gerar.",
        "property_id": str(property_id),
    }


@router.get(
    "/divergences",
    status_code=status.HTTP_200_OK,
)
async def list_divergences(
    property_id: UUID,
    status_filter: str | None = Query(default=None),
    type_filter: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    session: Session = Depends(get_db),
    current_user = Depends(get_current_user),
) -> dict:
    """Lista divergências do CAR com filtros."""
    # TODO: Implementar busca no banco
    return {
        "divergences": [],
        "total": 0,
        "limit": limit,
        "offset": offset,
    }


@router.get(
    "/methodology",
    status_code=status.HTTP_200_OK,
)
async def get_methodology() -> dict:
    """Retorna metodologia da auditoria CAR."""
    return {
        "methodology": (
            "A auditoria compara as geometrias declaradas no CAR (APP, RL, uso) com "
            "dados de satélite e bases oficiais:\n"
            "1. APP vs Hidrografia IBGE: buffer de 30m/50m/100m/200m/500m conforme Art. 4º CF\n"
            "2. RL: % da área total (20% geral, 35% Cerrado, 80% Amazônia) + localização\n"
            "3. Desmatamento: PRODES (anual, > 6.25ha) + DETER (alertas diários, > 3ha)\n"
            "4. Mudança de vegetação: MapBiomas Coleção 8 + Sentinel-2 NDVI/NDWI\n"
            "4. Classificação: MapBiomas Coleção 8 + Random Forest (Sentinel-2)\n\n"
            "Limitações: resolução espacial (10m Sentinel-2, 30m MapBiomas), "
            "cobertura de nuvens, sazonalidade, data de aquisição. "
            "Resultados são indicativos e requerem validação em campo."
        ),
        "data_sources": [
            "SICAR (CAR declaratório)",
            "PRODES/DETER (INPE) - desmatamento",
            "MapBiomas Coleção 8 - cobertura e uso",
            "IBGE - malha municipal e hidrografia",
            "Sentinel-2 (Planetary Computer) - NDVI/NDWI",
            "NASA POWER - dados meteorológicos",
        ],
        "limitations": [
            "Resolução espacial (10m Sentinel-2, 30m MapBiomas)",
            "Cobertura de nuvens",
            "Sazonalidade",
            "Data de aquisição das imagens",
        ],
        "disclaimer": (
            "Este relatório é uma observação de apoio baseada em dados de satélite e bases públicas. "
            "Não substitui vistoria técnica, laudo topográfico, CAR oficial ou regularização ambiental. "
            "As divergências apontadas requerem verificação em campo por profissional habilitado."
        )
    }