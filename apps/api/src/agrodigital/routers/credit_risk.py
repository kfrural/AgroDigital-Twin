"""Endpoint de apoio à avaliação de risco de crédito rural (AGD-076)."""

from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from agrodigital.db import get_db
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.properties import get_owned_property
from agrodigital.schemas import CreditRiskReport
from agrodigital.services.credit_risk import (
    DISCLAIMER,
    METHODOLOGY,
    get_credit_risk_service,
)

router = APIRouter(prefix="/properties/{property_id}/credit-risk", tags=["credit-risk"])


@router.get(
    "",
    response_model=CreditRiskReport,
    status_code=status.HTTP_200_OK,
)
def get_credit_risk(
    property_id: UUID,
    car_number: str | None = Query(default=None, max_length=80),
    session: Session = Depends(get_db),
    current_user=Depends(get_current_user),
) -> CreditRiskReport:
    """Retorna indicador de risco climático/jurídico observado para a propriedade."""
    get_owned_property(property_id, session, current_user)
    assessment = get_credit_risk_service(session).assess(property_id, car_number=car_number)
    return CreditRiskReport(
        property_id=assessment.property_id,
        property_name=assessment.property_name,
        generated_at=assessment.generated_at,
        score=assessment.score,
        level=assessment.level,
        confidence=assessment.confidence,
        simulated=assessment.simulated,
        climate_score=assessment.climate_score,
        legal_score=assessment.legal_score,
        factors=[
            factor.__dict__ | {"observed_at": factor.observed_at.isoformat() if factor.observed_at else None}
            for factor in assessment.factors
        ],
        data_sources=assessment.data_sources,
        data_gaps=assessment.data_gaps,
        methodology=assessment.methodology,
        disclaimer=assessment.disclaimer,
    )


@router.post(
    "/evaluate",
    response_model=CreditRiskReport,
    status_code=status.HTTP_200_OK,
)
def evaluate_credit_risk(
    property_id: UUID,
    car_number: str | None = Query(default=None, max_length=80),
    session: Session = Depends(get_db),
    current_user=Depends(get_current_user),
) -> CreditRiskReport:
    """Recalcula o indicador com os dados mais recentes."""
    return get_credit_risk(property_id, car_number, session, current_user)


@router.get("/methodology", status_code=status.HTTP_200_OK)
def get_methodology(current_user=Depends(get_current_user)) -> dict[str, object]:
    return {
        "methodology": METHODOLOGY,
        "disclaimer": DISCLAIMER,
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }
