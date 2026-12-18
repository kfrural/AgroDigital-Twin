from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.db import get_db
from agrodigital.models import Indicator, TerritoryElement, User
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.properties import get_owned_property
from agrodigital.schemas import IndicatorCreate, IndicatorList, IndicatorRead

router = APIRouter(prefix="/properties/{property_id}/indicators", tags=["indicators"])


def _indicator_read(value: Indicator) -> IndicatorRead:
    return IndicatorRead(
        id=value.id,
        property_id=value.property_id,
        element_id=value.element_id,
        source_id=value.source_id,
        code=value.code,
        value=value.value,
        unit=value.unit,
        period_start=value.period_start,
        period_end=value.period_end,
        method=value.method,
        computed_at=value.computed_at,
        validation_status=value.validation_status,
        created_at=value.created_at,
    )


@router.post("", response_model=IndicatorRead, status_code=status.HTTP_201_CREATED)
def create_indicator(
    property_id: UUID,
    payload: IndicatorCreate,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> IndicatorRead:
    property_ = get_owned_property(property_id, session, current_user)
    if payload.element_id is not None:
        element = session.scalar(
            select(TerritoryElement).where(
                TerritoryElement.id == payload.element_id,
                TerritoryElement.property_id == property_.id,
            )
        )
        if element is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Element does not belong to the property",
            )
    indicator = Indicator(
        property_id=property_.id,
        element_id=payload.element_id,
        source_id=payload.source_id,
        code=payload.code,
        value=payload.value,
        unit=payload.unit,
        period_start=payload.period_start,
        period_end=payload.period_end,
        method=payload.method,
        validation_status="pending",
        created_by=current_user.id,
    )
    session.add(indicator)
    session.commit()
    session.refresh(indicator)
    return _indicator_read(indicator)


@router.get("", response_model=IndicatorList)
def list_indicators(
    property_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> IndicatorList:
    property_ = get_owned_property(property_id, session, current_user)
    indicators = session.scalars(
        select(Indicator)
        .where(Indicator.property_id == property_.id)
        .order_by(Indicator.computed_at.desc())
    ).all()
    return IndicatorList(root=[_indicator_read(item) for item in indicators])
