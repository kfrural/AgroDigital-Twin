from __future__ import annotations

from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.db import get_db
from agrodigital.models import Alert, TerritoryElement, User
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.properties import get_owned_property
from agrodigital.schemas import AlertCreate, AlertList, AlertRead

router = APIRouter(prefix="/properties/{property_id}/alerts", tags=["alerts"])


def _alert_read(value: Alert) -> AlertRead:
    return AlertRead(
        id=value.id,
        property_id=value.property_id,
        element_id=value.element_id,
        kind=value.kind,
        severity=value.severity,
        title=value.title,
        description=value.description,
        evidence=value.evidence,
        confidence=value.confidence,
        observed_at=value.observed_at,
        status=value.status,
        recommended_action=value.recommended_action,
        validation_status=value.validation_status,
        created_at=value.created_at,
    )


@router.post("", response_model=AlertRead, status_code=status.HTTP_201_CREATED)
def create_alert(
    property_id: UUID,
    payload: AlertCreate,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AlertRead:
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
    alert = Alert(
        property_id=property_.id,
        element_id=payload.element_id,
        kind=payload.kind,
        severity=payload.severity,
        title=payload.title,
        description=payload.description,
        evidence=payload.evidence,
        confidence=(
            Decimal(str(payload.confidence))
            if payload.confidence is not None
            else None
        ),
        observed_at=payload.observed_at,
        status="open",
        recommended_action=payload.recommended_action,
        validation_status="pending",
    )
    session.add(alert)
    session.commit()
    session.refresh(alert)
    return _alert_read(alert)


@router.get("", response_model=AlertList)
def list_alerts(
    property_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AlertList:
    property_ = get_owned_property(property_id, session, current_user)
    alerts = session.scalars(
        select(Alert)
        .where(Alert.property_id == property_.id)
        .order_by(Alert.observed_at.desc(), Alert.created_at.desc())
    ).all()
    return AlertList(root=[_alert_read(item) for item in alerts])
