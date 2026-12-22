"""Serviço de alertas com regras configuráveis.

Alertas de observação: nunca afirmam diagnóstico, produtividade ou regularização.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from enum import Enum
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.models import Alert, Indicator, Property, TerritoryElement


class AlertSeverity(str, Enum):
    INFO = "info"
    WARNING = "warning"
    CRITICAL = "critical"


class AlertKind(str, Enum):
    NDVI_DROP = "ndvi_drop"
    DROUGHT = "drought"
    FROST_RISK = "frost_risk"
    EXCESSIVE_RAIN = "excessive_rain"
    HIGH_TEMPERATURE = "high_temperature"
    LOW_NDVI = "low_ndvi"


@dataclass
class AlertRule:
    """Regra para geração de alertas."""
    kind: AlertKind
    severity: AlertSeverity
    title: str
    description_template: str
    recommended_action: str

    # Thresholds
    ndvi_drop_threshold: float | None = None  # queda relativa (ex: 0.2 = 20%)
    ndvi_min_value: float | None = None       # NDVI absoluto mínimo
    precipitation_max_mm: float | None = None # chuva máxima em mm/dia
    precipitation_accumulated_mm: float | None = None  # acumulado em N dias
    precipitation_days: int = 7
    temperature_min_c: float | None = None    # risco de geada
    temperature_max_c: float | None = None    # calor extremo
    consecutive_days: int = 1                 # dias consecutivos acima/abaixo threshold


DEFAULT_RULES: list[AlertRule] = [
    AlertRule(
        kind=AlertKind.NDVI_DROP,
        severity=AlertSeverity.WARNING,
        title="Queda significativa de NDVI",
        description_template=(
            "NDVI caiu {drop_percent:.0%} nos últimos {days} dias "
            "(de {previous:.2f} para {current:.2f}) no elemento {element_name}."
        ),
        recommended_action=(
            "Verificar estresse hídrico, pragas, doenças ou deficiência nutricional "
            "no campo. Considerar visita técnica para diagnóstico."
        ),
        ndvi_drop_threshold=0.15,
        consecutive_days=14,
    ),
    AlertRule(
        kind=AlertKind.LOW_NDVI,
        severity=AlertSeverity.CRITICAL,
        title="NDVI muito baixo",
        description_template=(
            "NDVI atingiu {value:.2f} no elemento {element_name}, "
            "indicando vegetação muito escassa ou solo exposto."
        ),
        recommended_action=(
            "Verificar se há falha de plantio, morte de vegetação ou solo exposto. "
            "Avaliar necessidade de replantio ou correção."
        ),
        ndvi_min_value=0.2,
    ),
    AlertRule(
        kind=AlertKind.DROUGHT,
        severity=AlertSeverity.WARNING,
        title="Seca prolongada",
        description_template=(
            "Precipitação acumulada de {accumulated:.1f} mm nos últimos {days} dias "
            "no elemento {element_name}, abaixo do esperado."
        ),
        recommended_action=(
            "Monitorar umidade do solo. Considerar irrigação suplementar se disponível. "
            "Avaliar estresse hídrico nas culturas."
        ),
        precipitation_accumulated_mm=10.0,
        precipitation_days=14,
    ),
    AlertRule(
        kind=AlertKind.FROST_RISK,
        severity=AlertSeverity.CRITICAL,
        title="Risco de geada",
        description_template=(
            "Temperatura mínima prevista de {temp:.1f}°C nas próximas 24h "
            "na propriedade {property_name}. Risco de danos às culturas sensíveis."
        ),
        recommended_action=(
            "Aplicar medidas de proteção contra geada (irrigação, coberturas, aquecedores). "
            "Prioritar áreas com culturas mais sensíveis."
        ),
        temperature_min_c=2.0,
    ),
    AlertRule(
        kind=AlertKind.HIGH_TEMPERATURE,
        severity=AlertSeverity.WARNING,
        title="Calor extremo",
        description_template=(
            "Temperatura máxima prevista de {temp:.1f}°C nas próximas 24h "
            "na propriedade {property_name}. Risco de estresse térmico."
        ),
        recommended_action=(
            "Aumentar frequência de irrigação. Evitar aplicação de agroquímicos "
            "nas horas mais quentes. Monitorar sinais de estresse térmico."
        ),
        temperature_max_c=38.0,
    ),
    AlertRule(
        kind=AlertKind.EXCESSIVE_RAIN,
        severity=AlertSeverity.WARNING,
        title="Chuva excessiva",
        description_template=(
            "Precipitação de {rain:.1f} mm nas últimas 24h na propriedade {property_name}. "
            "Risco de encharcamento, erosão e perdas de nutrientes."
        ),
        recommended_action=(
            "Verificar drenagem das áreas. Adiar aplicação de fertilizantes e defensivos. "
            "Monitorar encharcamento em áreas baixas."
        ),
        precipitation_max_mm=80.0,
    ),
]


class AlertService:
    """Serviço de geração e gestão de alertas."""

    def __init__(self, session: Session):
        self.session = session

    def evaluate_rules_for_property(
        self,
        property_id: UUID,
        rules: list[AlertRule] | None = None,
    ) -> list[Alert]:
        """Avalia todas as regras para uma propriedade e cria alertas se necessário."""
        rules = rules or DEFAULT_RULES
        created_alerts: list[Alert] = []

        # Busca dados necessários
        property_ = self.session.get(Property, str(property_id))
        if not property_:
            return created_alerts

        for rule in rules:
            alerts = self._evaluate_rule(property_, rule)
            for alert in alerts:
                # Verifica se já existe alerta similar recente (evita duplicatas)
                if not self._similar_alert_exists(property_id, alert, hours=24):
                    self.session.add(alert)
                    created_alerts.append(alert)

        if created_alerts:
            self.session.commit()
            for alert in created_alerts:
                self.session.refresh(alert)

        return created_alerts

    def _evaluate_rule(self, property_: Property, rule: AlertRule) -> list[Alert]:
        """Avalia uma regra específica para a propriedade."""
        alerts: list[Alert] = []

        if rule.kind == AlertKind.NDVI_DROP:
            alerts.extend(self._check_ndvi_drop(property_, rule))
        elif rule.kind == AlertKind.LOW_NDVI:
            alerts.extend(self._check_low_ndvi(property_, rule))
        elif rule.kind == AlertKind.DROUGHT:
            alerts.extend(self._check_drought(property_, rule))
        elif rule.kind == AlertKind.FROST_RISK:
            alerts.extend(self._check_frost_risk(property_, rule))
        elif rule.kind == AlertKind.HIGH_TEMPERATURE:
            alerts.extend(self._check_high_temperature(property_, rule))
        elif rule.kind == AlertKind.EXCESSIVE_RAIN:
            alerts.extend(self._check_excessive_rain(property_, rule))

        return alerts

    def _check_ndvi_drop(self, property_: Property, rule: AlertRule) -> list[Alert]:
        """Verifica queda significativa de NDVI."""
        alerts: list[Alert] = []

        # Busca indicadores NDVI recentes
        stmt = select(Indicator).where(
            Indicator.property_id == property_.id,
            Indicator.code == "NDVI",
            Indicator.computed_at >= datetime.now(timezone.utc) - timedelta(days=60),
        ).order_by(Indicator.computed_at.desc())

        ndvi_records = self.session.scalars(stmt).all()
        if len(ndvi_records) < 2:
            return alerts

        # Agrupa por elemento
        by_element: dict[str, list[Indicator]] = {}
        for ind in ndvi_records:
            key = str(ind.element_id) if ind.element_id else "property"
            by_element.setdefault(key, []).append(ind)

        for element_id, records in by_element.items():
            records.sort(key=lambda r: r.computed_at)
            if len(records) < 2:
                continue

            latest = records[-1]
            previous = records[-2]

            if previous.value > 0:
                drop = (previous.value - latest.value) / previous.value
                if drop >= (rule.ndvi_drop_threshold or 0.15):
                    element = self.session.get(TerritoryElement, element_id) if element_id != "property" else None
                    element_name = element.name if element else "propriedade"

                    alert = Alert(
                        property_id=property_.id,
                        element_id=UUID(element_id) if element_id != "property" else None,
                        kind="ndvi_drop",
                        severity="warning",
                        title="Queda significativa de NDVI",
                        description=rule.description_template.format(
                            drop_percent=(previous.value - latest.value) / previous.value,
                            days=14,
                            previous=previous.value,
                            current=latest.value,
                            element_name=element_name,
                        ),
                        evidence={
                            "ndvi_current": latest.value,
                            "ndvi_previous": previous.value,
                            "drop_percent": (previous.value - latest.value) / previous.value,
                            "element_id": element_id,
                        },
                        confidence=Decimal("0.7"),
                        observed_at=latest.computed_at,
                        status="open",
                        recommended_action=rule.recommended_action,
                        validation_status="pending",
                        created_by="system",
                    )
                    alerts.append(alert)

        return alerts

    def _check_low_ndvi(self, property_: Property, rule: AlertRule) -> list[Alert]:
        """Verifica NDVI muito baixo."""
        alerts: list[Alert] = []

        stmt = select(Indicator).where(
            Indicator.property_id == property_.id,
            Indicator.code == "NDVI",
            Indicator.computed_at >= datetime.now(timezone.utc) - timedelta(days=30),
        ).order_by(Indicator.computed_at.desc())

        ndvi_records = self.session.scalars(stmt).all()

        for ind in ndvi_records:
            if ind.value is not None and ind.value < (rule.ndvi_min_value or 0.2):
                # Evita duplicatas recentes
                if self._similar_alert_exists_by_kind(property_.id, ind.id, "low_ndvi", hours=72):
                    continue

                element = self.session.get(TerritoryElement, ind.element_id) if ind.element_id else None
                element_name = element.name if element else "propriedade"

                alert = Alert(
                    property_id=property_.id,
                    element_id=ind.element_id,
                    kind="low_ndvi",
                    severity="critical",
                    title="NDVI muito baixo",
                    description=(
                        f"NDVI atingiu {ind.value:.2f} no elemento {element_name}, "
                        "indicando vegetação muito escassa."
                    ),
                    evidence={
                        "ndvi_value": ind.value,
                        "threshold": rule.ndvi_min_value,
                        "element_id": str(ind.element_id) if ind.element_id else None,
                    },
                    confidence=Decimal("0.8"),
                    observed_at=ind.computed_at,
                    status="open",
                    recommended_action=(
                        "Verificar se há falha de plantio, morte de vegetação ou solo exposto. "
                        "Avaliar necessidade de replantio ou correção."
                    ),
                    validation_status="pending",
                    created_by="system",
                )
                alerts.append(alert)

        return alerts

    def _check_drought(self, property_: Property, rule: AlertRule) -> list[Alert]:
        """Verifica seca prolongada via precipitação acumulada."""
        alerts: list[Alert] = []

        # Busca indicadores de precipitação
        stmt = select(Indicator).where(
            Indicator.property_id == property_.id,
            Indicator.code == "PRECIPITATION",
            Indicator.computed_at >= datetime.now(timezone.utc) - timedelta(days=rule.precipitation_days),
        )

        precip_records = self.session.scalars(stmt).all()
        if not precip_records:
            return alerts

        total_precip = sum(r.value for r in precip_records if r.value is not None)
        threshold = rule.precipitation_accumulated_mm or 10.0

        if total_precip < threshold:
            if self._similar_alert_exists_by_kind(property_.id, "property", "drought", hours=168):
                return alerts

            alert = Alert(
                property_id=property_.id,
                kind="drought",
                severity="warning",
                title="Seca prolongada",
                description=(
                    f"Precipitação acumulada de {total_precip:.1f} mm nos últimos "
                    f"{rule.precipitation_days} dias, abaixo do esperado ({threshold} mm)."
                ),
                evidence={
                    "accumulated_mm": total_precip,
                    "threshold_mm": threshold,
                    "days": rule.precipitation_days,
                },
                confidence=Decimal("0.7"),
                observed_at=datetime.now(timezone.utc),
                status="open",
                recommended_action=(
                    "Monitorar umidade do solo. Considerar irrigação suplementar se disponível. "
                    "Avaliar estresse hídrico nas culturas."
                ),
                validation_status="pending",
                created_by="system",
            )
            alerts.append(alert)

        return alerts

    def _check_frost_risk(self, property_: Property, rule: AlertRule) -> list[Alert]:
        """Verifica risco de geada baseado em temperatura mínima."""
        # Placeholder - integração com previsão de tempo
        return []

    def _check_high_temperature(self, property_: Property, rule: AlertRule) -> list[Alert]:
        """Verifica calor extremo."""
        # Placeholder - integração com previsão de tempo
        return []

    def _check_excessive_rain(self, property_: Property, rule: AlertRule) -> list[Alert]:
        """Verifica chuva excessiva."""
        # Placeholder - integração com previsão de tempo
        return []

    def _similar_alert_exists(
        self,
        property_id: UUID,
        alert: Alert,
        hours: int = 24,
    ) -> bool:
        """Verifica se alerta similar já existe no período."""
        # Para alertas baseados em elemento
        if alert.element_id:
            existing = self.session.scalars(
                select(Alert).where(
                    Alert.property_id == property_id,
                    Alert.element_id == alert.element_id,
                    Alert.kind == alert.kind,
                    Alert.status == "open",
                    Alert.created_at >= datetime.now(timezone.utc) - timedelta(hours=hours),
                )
            ).first()
        else:
            # Alerta de propriedade
            existing = self.session.scalars(
                select(Alert).where(
                    Alert.property_id == property_id,
                    Alert.element_id.is_(None),
                    Alert.kind == alert.kind,
                    Alert.status == "open",
                    Alert.created_at >= datetime.now(timezone.utc) - timedelta(hours=hours),
                )
            ).first()

        return existing is not None

    def _similar_alert_exists_by_kind(
        self,
        property_id: UUID,
        element_id: UUID | str,
        kind: str,
        hours: int = 24,
    ) -> bool:
        """Verifica alerta similar por tipo."""
        if element_id != "property":
            elem_id = str(element_id) if isinstance(element_id, UUID) else element_id
            existing = self.session.scalars(
                select(Alert).where(
                    Alert.property_id == property_id,
                    Alert.element_id == UUID(elem_id),
                    Alert.kind == kind,
                    Alert.status == "open",
                    Alert.created_at >= datetime.now(timezone.utc) - timedelta(hours=hours),
                )
            ).first()
        else:
            existing = self.session.scalars(
                select(Alert).where(
                    Alert.property_id == property_id,
                    Alert.element_id.is_(None),
                    Alert.kind == kind,
                    Alert.status == "open",
                    Alert.created_at >= datetime.now(timezone.utc) - timedelta(hours=hours),
                )
            ).first()
        return existing is not None


def get_alert_service(session: Session) -> AlertService:
    """Factory para AlertService."""
    return AlertService(session)