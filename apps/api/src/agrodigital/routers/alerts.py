"""Endpoint de alertas com regras configuráveis.

Alertas de observação: nunca afirmam diagnóstico, produtividade ou regularização.
"""
from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.config import get_settings
from agrodigital.db import get_db
from agrodigital.models import Alert
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.properties import get_owned_property
from agrodigital.schemas import (
    AlertEvaluateRequest,
    AlertList,
    AlertRead,
    AlertRuleList,
    AlertRuleRead,
)
from agrodigital.services.alerts import DEFAULT_RULES, get_alert_service

router = APIRouter(prefix="/properties/{property_id}/alerts", tags=["alerts"])


@router.get(
    "",
    response_model=AlertList,
    status_code=status.HTTP_200_OK,
)
def list_alerts(
    property_id: UUID,
    status_filter: str | None = Query(default=None, pattern="^(open|acknowledged|resolved|dismissed)$"),
    severity_filter: str | None = Query(default=None, pattern="^(info|warning|critical)$"),
    kind_filter: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    session: Session = Depends(get_db),
    current_user = Depends(get_current_user),
) -> AlertList:
    """Lista alertas da propriedade com filtros."""
    property_ = get_owned_property(property_id, session, current_user)

    stmt = select(Alert).where(Alert.property_id == property_.id)

    if status_filter:
        stmt = stmt.where(Alert.status == status_filter)
    if severity_filter:
        stmt = stmt.where(Alert.severity == severity_filter)
    if kind_filter:
        stmt = stmt.where(Alert.kind == kind_filter)

    stmt = stmt.order_by(Alert.created_at.desc()).limit(limit).offset(offset)

    alerts = session.scalars(stmt).all()
    return AlertList(root=alerts)


@router.post(
    "/evaluate",
    response_model=AlertList,
    status_code=status.HTTP_200_OK,
)
async def evaluate_alerts(
    property_id: UUID,
    payload: AlertEvaluateRequest,
    session: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    settings = Depends(get_settings),
) -> AlertList:
    """Avalia regras de alerta para a propriedade e cria novos alertas se necessário."""
    property_ = get_owned_property(property_id, session, current_user)

    alert_service = get_alert_service(session)

    rules_to_evaluate = DEFAULT_RULES
    if payload.rule_kinds:
        rules_to_evaluate = [r for r in DEFAULT_RULES if r.kind in payload.rule_kinds]

    created_alerts = alert_service.evaluate_rules_for_property(
        property_id=property_.id,
        rules=rules_to_evaluate,
    )

    return AlertList(root=created_alerts)


@router.get(
    "/rules",
    response_model=AlertRuleList,
    status_code=status.HTTP_200_OK,
)
def list_alert_rules() -> AlertRuleList:
    """Lista regras de alerta disponíveis."""
    rule_reads = [
        AlertRuleRead(
            kind=rule.kind,
            severity=rule.severity,
            title=rule.title,
            description_template=rule.description_template,
            recommended_action=rule.recommended_action,
            ndvi_drop_threshold=rule.ndvi_drop_threshold,
            ndvi_min_value=rule.ndvi_min_value,
            precipitation_max_mm=rule.precipitation_max_mm,
            precipitation_accumulated_mm=rule.precipitation_accumulated_mm,
            precipitation_days=rule.precipitation_days,
            temperature_min_c=rule.temperature_min_c,
            temperature_max_c=rule.temperature_max_c,
            consecutive_days=rule.consecutive_days,
        )
        for rule in DEFAULT_RULES
    ]
    return AlertRuleList(root=rule_reads)


@router.patch(
    "/{alert_id}",
    response_model=AlertRead,
    status_code=status.HTTP_200_OK,
)
def update_alert(
    property_id: UUID,
    alert_id: UUID,
    new_status: str = Query(..., pattern="^(open|acknowledged|resolved|dismissed)$"),
    comment: str | None = None,
    session: Session = Depends(get_db),
    current_user = Depends(get_current_user),
) -> AlertRead:
    """Atualiza status do alerta."""
    property_ = get_owned_property(property_id, session, current_user)

    alert = session.scalar(
        select(Alert).where(
            Alert.id == alert_id,
            Alert.property_id == property_.id,
        )
    )
    if not alert:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Alert not found",
        )

    alert.status = new_status
    alert.updated_by = current_user.id
    if comment:
        alert.evidence = alert.evidence or {}
        alert.evidence["resolution_comment"] = comment
        alert.evidence["resolved_at"] = datetime.now(timezone.utc).isoformat()

    session.commit()
    session.refresh(alert)
    return AlertRead.model_validate(alert)


@router.get(
    "/{alert_id}",
    response_model=AlertRead,
    status_code=status.HTTP_200_OK,
)
def get_alert(
    property_id: UUID,
    alert_id: UUID,
    session: Session = Depends(get_db),
    current_user = Depends(get_current_user),
) -> AlertRead:
    """Detalhe de um alerta."""
    property_ = get_owned_property(property_id, session, current_user)

    alert = session.scalar(
        select(Alert).where(
            Alert.id == alert_id,
            Alert.property_id == property_.id,
        )
    )
    if not alert:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Alert not found",
        )

    return AlertRead.model_validate(alert)