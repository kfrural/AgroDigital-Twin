"""Resumo observacional do painel logado, isolado por proprietário."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from agrodigital.models import Alert, Indicator, Property, TerritoryElement

DISCLAIMER = (
    "Resumo observacional das propriedades do usuário autenticado. "
    "Indicadores climáticos e espectrais são sinais de acompanhamento, "
    "não diagnóstico, laudo ou garantia de produtividade."
)


@dataclass
class DashboardSummaryData:
    owner_id: UUID
    generated_at: datetime
    properties_count: int
    total_area_ha: float
    total_elements_count: int
    open_alerts_count: int
    latest_ndvi: float | None
    latest_ndvi_at: datetime | None
    simulated: bool = False
    data_sources: list[str] | None = None
    disclaimer: str = DISCLAIMER


class DashboardService:
    def __init__(self, session: Session):
        self.session = session

    def summarize(self, owner_id: UUID) -> DashboardSummaryData:
        now = datetime.now(timezone.utc)
        property_ids = select(Property.id).where(Property.owner_id == owner_id)

        area_total = self.session.scalar(
            select(func.coalesce(func.sum(Property.area_ha), 0.0)).where(
                Property.owner_id == owner_id
            )
        )
        properties_count = self.session.scalar(
            select(func.count(Property.id)).where(Property.owner_id == owner_id)
        )
        elements_count = self.session.scalar(
            select(func.count(TerritoryElement.id)).where(
                TerritoryElement.property_id.in_(property_ids)
            )
        )
        alerts_count = self.session.scalar(
            select(func.count(Alert.id)).where(
                Alert.property_id.in_(property_ids),
                Alert.status == "open",
            )
        )
        latest_ndvi = self.session.execute(
            select(Indicator.value, Indicator.computed_at)
            .where(
                Indicator.property_id.in_(property_ids),
                Indicator.code == "NDVI",
            )
            .order_by(Indicator.computed_at.desc())
            .limit(1)
        ).first()

        return DashboardSummaryData(
            owner_id=owner_id,
            generated_at=now,
            properties_count=int(properties_count or 0),
            total_area_ha=round(float(area_total or 0.0), 4),
            total_elements_count=int(elements_count or 0),
            open_alerts_count=int(alerts_count or 0),
            latest_ndvi=float(latest_ndvi[0]) if latest_ndvi else None,
            latest_ndvi_at=latest_ndvi[1] if latest_ndvi else None,
            data_sources=["Propriedades, elementos, alertas e indicadores do usuário"],
        )


def get_dashboard_service(session: Session) -> DashboardService:
    return DashboardService(session)
