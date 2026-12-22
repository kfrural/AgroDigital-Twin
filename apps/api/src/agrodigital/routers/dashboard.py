"""Resumo do dashboard logado (AGD-078/079)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from agrodigital.db import get_db
from agrodigital.routers.auth import get_current_user
from agrodigital.schemas import DashboardSummary
from agrodigital.services.dashboard import get_dashboard_service

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get(
    "/summary",
    response_model=DashboardSummary,
    status_code=status.HTTP_200_OK,
)
def get_dashboard_summary(
    session: Session = Depends(get_db),
    current_user=Depends(get_current_user),
) -> DashboardSummary:
    """Retorna KPIs agregados das propriedades do usuário autenticado."""
    data = get_dashboard_service(session).summarize(current_user.id)
    return DashboardSummary(
        owner_id=data.owner_id,
        generated_at=data.generated_at,
        properties_count=data.properties_count,
        total_area_ha=data.total_area_ha,
        total_elements_count=data.total_elements_count,
        open_alerts_count=data.open_alerts_count,
        latest_ndvi=data.latest_ndvi,
        latest_ndvi_at=data.latest_ndvi_at,
        simulated=data.simulated,
        data_sources=data.data_sources or [],
        disclaimer=data.disclaimer,
    )
