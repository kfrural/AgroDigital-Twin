"""Endpoint de auditoria observacional do CAR (AGD-074)."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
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
from agrodigital.services.car_audit import DISCLAIMER, METHODOLOGY, get_car_audit_service

router = APIRouter(prefix="/properties/{property_id}/car-audit", tags=["car-audit"])


def _serialize_report(report) -> CarAuditReport:
    return CarAuditReport(
        property_id=report.property_id,
        property_name=report.property_name,
        car_number=report.car_number,
        generated_at=report.generated_at,
        overall_status=report.overall_status.value,
        total_divergences=report.total_divergences,
        divergences=[
            CarAuditDivergence(
                type=d.type.value,
                status=d.status.value,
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


def _run_audit(property_id: UUID, payload: CarAuditRequest, session, settings) -> CarAuditReport:
    try:
        report = get_car_audit_service(session, settings).audit_property(
            property_id=property_id,
            car_geometry=payload.car_geometry,
            car_app_geometry=payload.car_app_geometry,
            car_rl_geometry=payload.car_rl_geometry,
            declared_rl_percentage=payload.declared_rl_percentage,
            car_number=payload.car_number,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc
    return _serialize_report(report)


@router.post(
    "",
    response_model=CarAuditReport,
    status_code=status.HTTP_200_OK,
)
async def run_car_audit(
    property_id: UUID,
    payload: CarAuditRequest,
    session: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    settings=Depends(get_settings),
) -> CarAuditReport:
    """Executa auditoria observacional do CAR usando dados declarados e sinais da plataforma."""
    get_owned_property(property_id, session, current_user)
    return _run_audit(property_id, payload, session, settings)


@router.get(
    "/report",
    response_model=CarAuditReport,
    status_code=status.HTTP_200_OK,
)
async def get_car_audit_report(
    property_id: UUID,
    car_number: str | None = Query(default=None),
    session: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    settings=Depends(get_settings),
) -> CarAuditReport:
    """Recalcula o relatório observacional com os dados mais recentes da propriedade."""
    get_owned_property(property_id, session, current_user)
    return _run_audit(property_id, CarAuditRequest(car_number=car_number), session, settings)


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
    current_user=Depends(get_current_user),
    settings=Depends(get_settings),
) -> dict:
    """Lista divergências do relatório observacional atual com filtros."""
    get_owned_property(property_id, session, current_user)
    report = _run_audit(property_id, CarAuditRequest(), session, settings)
    items = [
        d.model_dump(mode="json")
        for d in report.divergences
        if (not status_filter or d.status == status_filter)
        and (not type_filter or d.type == type_filter)
    ]
    return {
        "divergences": items[offset : offset + limit],
        "total": len(items),
        "limit": limit,
        "offset": offset,
        "generated_at": report.generated_at.isoformat(),
    }


@router.get(
    "/methodology",
    status_code=status.HTTP_200_OK,
)
async def get_methodology() -> dict:
    """Retorna metodologia, fontes efetivamente usadas e limitações."""
    return {
        "methodology": METHODOLOGY,
        "sources_used_on_demand": [
            "Geometria da propriedade e geometrias declaradas (APP/RL)",
            "Elementos validados do inventário",
            "Indicadores NDVI e alertas de vegetação",
        ],
        "sources_not_integrated": [
            "SICAR (consulta direta ao CAR oficial)",
            "PRODES/DETER (INPE)",
            "MapBiomas Coleção 8",
            "Hidrografia IBGE (buffers de APP)",
        ],
        "limitations": [
            "Resolução espacial e cobertura de nuvens das imagens",
            "Sazonalidade e data de aquisição",
            "Ausência de vistoria em campo e de consulta às bases oficiais",
        ],
        "disclaimer": DISCLAIMER,
    }
