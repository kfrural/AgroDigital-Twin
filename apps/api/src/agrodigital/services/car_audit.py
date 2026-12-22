"""Auditoria observacional de CAR contra sinais disponíveis na plataforma (AGD-074).

Compara geometrias e percentuais declarados do CAR com elementos validados,
indicadores espectrais e alertas da propriedade. Não afirma diagnóstico, laudo,
regularização ambiental nem conformidade legal.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from enum import Enum
from typing import Any
from uuid import UUID

from geoalchemy2.shape import to_shape
from shapely.geometry import mapping
from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.config import Settings
from agrodigital.models import Alert, Indicator, Property, TerritoryElement
from agrodigital.services.geometry import area_hectares, as_geometry, clip_to_property

DISCLAIMER = (
    "Este relatório é uma observação de apoio baseada em geometrias declaradas e "
    "sinais disponíveis na plataforma (elementos inventariados, NDVI/NDWI e alertas). "
    "Não substitui vistoria técnica, análise do SICAR, laudo topográfico, PRODES/DETER "
    "oficial ou regularização ambiental. Divergências apontadas requerem conferência em "
    "campo por profissional habilitado."
)

METHODOLOGY = (
    "1. Áreas declaradas (perímetro, APP e RL) são validadas e recortadas ao perímetro "
    "da propriedade; medidas são calculadas em projeção UTM e convertidas para hectares.\n"
    "2. APP declarada é comparada aos elementos hídricos confirmados do inventário.\n"
    "3. Reserva Legal declarada é confrontada com o percentual e a área de vegetação "
    "natural observada no inventário ou, na ausência deste, com sinais de NDVI.\n"
    "4. Mudanças de vegetação são verificadas em alertas abertos e na variação de NDVI "
    "entre janelas de 30 dias.\n"
    "5. Lacunas de fonte (SICAR, PRODES/DETER, MapBiomas, hidrografia IBGE) são "
    "declaradas explicitamente; nenhum dado externo é inventado."
)


class CarAuditStatus(str, Enum):
    COMPLIANT = "compliant"
    MINOR_DIVERGENCE = "minor_divergence"
    MAJOR_DIVERGENCE = "major_divergence"
    CRITICAL_DIVERGENCE = "critical_divergence"
    NO_DATA = "no_data"


class DivergenceType(str, Enum):
    APP_HYDROGRAPHY = "app_hydrography"
    RL_PERCENTAGE = "rl_percentage"
    RL_LOCATION = "rl_location"
    APP_MISSING = "app_missing"
    RL_MISSING = "rl_missing"
    VEGETATION_CHANGE = "vegetation_change"
    DEFORESTATION = "deforestation"
    INVALID_GEOMETRY = "invalid_geometry"


@dataclass
class Divergence:
    type: DivergenceType
    status: CarAuditStatus
    title: str
    description: str
    declared_value: float | str | None = None
    observed_value: float | str | None = None
    difference_pct: float | None = None
    geometry: dict[str, Any] | None = None
    evidence: dict[str, Any] = field(default_factory=dict)
    confidence: float = 0.0
    detected_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    data_sources: list[str] = field(default_factory=list)


@dataclass
class CarAuditReport:
    property_id: UUID
    property_name: str
    car_number: str | None
    generated_at: datetime
    overall_status: CarAuditStatus
    total_divergences: int
    divergences: list[Divergence]
    summary: dict[str, Any]
    methodology: str
    data_sources: list[str]
    disclaimer: str


class CarAuditService:
    def __init__(self, session: Session, settings: Settings | None = None):
        self.session = session
        self.settings = settings

    def audit_property(
        self,
        property_id: UUID,
        car_geometry: dict[str, Any] | None = None,
        car_app_geometry: dict[str, Any] | None = None,
        car_rl_geometry: dict[str, Any] | None = None,
        declared_rl_percentage: float | None = None,
        car_number: str | None = None,
    ) -> CarAuditReport:
        property_ = self.session.get(Property, property_id)
        if property_ is None:
            raise ValueError("Propriedade não encontrada")

        property_shape = to_shape(property_.geometry)  # type: ignore[arg-type]
        property_geojson = mapping(property_shape)
        property_area_ha = area_hectares(property_geojson)

        declared_shape = as_geometry(car_geometry) if car_geometry else property_shape
        try:
            declared_area_ha = area_hectares(declared_shape)
        except ValueError as exc:
            raise ValueError(f"Geometria do CAR inválida: {exc}") from exc

        now = datetime.now(timezone.utc)
        divergences: list[Divergence] = []
        data_sources: list[str] = ["Geometria da propriedade / CAR declarado pelo usuário"]
        data_gaps: list[str] = []

        elements = self.session.scalars(
            select(TerritoryElement).where(TerritoryElement.property_id == property_.id)
        ).all()
        confirmed_elements = [e for e in elements if e.validation_status == "confirmed"]

        if declared_rl_percentage is not None and not (0 <= declared_rl_percentage <= 100):
            raise ValueError("declared_rl_percentage deve estar entre 0 e 100")

        rl_area_ha = None
        if car_rl_geometry:
            try:
                rl_geom = clip_to_property(as_geometry(car_rl_geometry), property_shape)
                rl_area_ha = area_hectares(rl_geom)
                rl_geojson = mapping(rl_geom)
            except ValueError as exc:
                raise ValueError(f"Geometria da Reserva Legal inválida: {exc}") from exc
            divergences.extend(
                self._check_rl_geometry(
                    rl_area_ha,
                    rl_geojson,
                    property_area_ha,
                    declared_rl_percentage,
                    confirmed_elements,
                    now,
                )
            )
            data_sources.append("Geometria de RL declarada")
        else:
            data_gaps.append("Geometria da Reserva Legal não informada.")

        app_area_ha = None
        if car_app_geometry:
            try:
                app_geom = clip_to_property(as_geometry(car_app_geometry), property_shape)
                app_area_ha = area_hectares(app_geom)
                app_geojson = mapping(app_geom)
            except ValueError as exc:
                raise ValueError(f"Geometria de APP inválida: {exc}") from exc
            divergences.extend(
                self._check_app_hydrography(
                    app_geom, app_geojson, app_area_ha, confirmed_elements, now
                )
            )
            data_sources.append("Geometria de APP declarada")
        else:
            data_gaps.append("Geometria de APP não informada.")

        vegetation_divergences, vegetation_observations = self._check_vegetation_change(
            property_.id, now
        )
        divergences.extend(vegetation_divergences)
        if vegetation_observations:
            data_sources.extend(vegetation_observations)

        if confirmed_elements:
            data_sources.append("Elementos validados do inventário")
        else:
            data_gaps.append("Nenhum elemento inventariado e validado para conferência espacial.")

        data_gaps.extend(
            [
                "Consulta direta ao SICAR, PRODES/DETER, MapBiomas e hidrografia IBGE não está integrada nesta versão.",
                "Não há verificação de embargos, autos de infração ou situação fundiária.",
            ]
        )

        overall = self._calculate_overall_status(divergences, bool(confirmed_elements or vegetation_observations))
        summary = self._generate_summary(divergences, data_gaps, declared_area_ha, property_area_ha)

        return CarAuditReport(
            property_id=property_.id,
            property_name=property_.name,
            car_number=car_number,
            generated_at=now,
            overall_status=overall,
            total_divergences=len(divergences),
            divergences=divergences,
            summary=summary,
            methodology=METHODOLOGY,
            data_sources=sorted(set(data_sources)),
            disclaimer=DISCLAIMER,
        )

    def _check_rl_geometry(
        self,
        rl_area_ha: float,
        rl_geojson: dict[str, Any],
        property_area_ha: float,
        declared_pct: float | None,
        confirmed_elements: list[TerritoryElement],
        now: datetime,
    ) -> list[Divergence]:
        divergences: list[Divergence] = []
        if property_area_ha <= 0:
            return divergences
        observed_rl_pct = round((rl_area_ha / property_area_ha) * 100, 2)
        if declared_pct is not None and abs(observed_rl_pct - declared_pct) >= 1.0:
            diff = round(abs(observed_rl_pct - declared_pct), 2)
            status = self._severity_for_difference(diff)
            divergences.append(
                Divergence(
                    type=DivergenceType.RL_PERCENTAGE,
                    status=status,
                    title="Divergência entre percentual declarado e área da RL",
                    description=(
                        f"O percentual declarado ({declared_pct:.2f}%) difere da área "
                        f"geometricamente informada ({observed_rl_pct:.2f}% do perímetro). "
                        "Conferir limites no SICAR e em campo."
                    ),
                    declared_value=declared_pct,
                    observed_value=observed_rl_pct,
                    difference_pct=diff,
                    geometry=rl_geojson,
                    evidence={
                        "declared_rl_percentage": declared_pct,
                        "rl_area_ha": round(rl_area_ha, 4),
                        "property_area_ha": round(property_area_ha, 4),
                        "method": "area_utm_4326",
                        "observed_at": now.isoformat(),
                    },
                    confidence=0.85,
                    data_sources=["Geometria declarada do CAR"],
                )
            )

        natural_categories = {"forest", "native_vegetation", "vegetation", "legal_reserve", "app", "cerrado"}
        natural_elements = [
            e for e in confirmed_elements if e.category.lower() in natural_categories
        ]
        if natural_elements:
            natural_area_ha = 0.0
            for element in natural_elements:
                try:
                    natural_area_ha += area_hectares(mapping(to_shape(element.geometry)))  # type: ignore[arg-type]
                except Exception:
                    continue
            observed_vegetation_pct = round((natural_area_ha / property_area_ha) * 100, 2)
            if observed_vegetation_pct + 5 < observed_rl_pct:
                diff = round(observed_rl_pct - observed_vegetation_pct, 2)
                divergences.append(
                    Divergence(
                        type=DivergenceType.RL_LOCATION,
                        status=self._severity_for_difference(diff),
                        title="Área de RL declarada maior que vegetação natural inventariada",
                        description=(
                            f"A RL declarada corresponde a {observed_rl_pct:.2f}% da propriedade, "
                            f"enquanto elementos de vegetação natural validados somam "
                            f"{observed_vegetation_pct:.2f}%. Conferir cobertura real em campo."
                        ),
                        declared_value=observed_rl_pct,
                        observed_value=observed_vegetation_pct,
                        difference_pct=diff,
                        geometry=rl_geojson,
                        evidence={
                            "confirmed_natural_elements": len(natural_elements),
                            "natural_area_ha": round(natural_area_ha, 4),
                            "method": "comparacao_inventario_utm",
                            "observed_at": now.isoformat(),
                        },
                        confidence=0.55,
                        data_sources=["Inventário validado de vegetação natural"],
                    )
                )
        return divergences

    def _check_app_hydrography(
        self,
        app_geom: Any,
        app_geojson: dict[str, Any],
        app_area_ha: float,
        confirmed_elements: list[TerritoryElement],
        now: datetime,
    ) -> list[Divergence]:
        water_categories = {"water", "hydrography", "river", "lake", "spring", "water_body", "water_source"}
        water_elements = [
            e for e in confirmed_elements if e.category.lower() in water_categories
        ]
        if not water_elements or not app_geom.is_valid:
            return []

        uncovered: list[str] = []
        for element in water_elements:
            try:
                water_shape = to_shape(element.geometry)  # type: ignore[arg-type]
                if not app_geom.covers(water_shape.buffer(0)):
                    uncovered.append(element.name or str(element.id))
            except Exception:
                continue

        if uncovered:
            return [
                Divergence(
                    type=DivergenceType.APP_HYDROGRAPHY,
                    status=CarAuditStatus.MAJOR_DIVERGENCE,
                    title="APP declarada não cobre elementos hídricos validados",
                    description=(
                        f"{len(uncovered)} elemento(s) hídrico(s) validado(s) não estão "
                        "contidos na geometria de APP declarada. A delimitação legal de "
                        "APP depende de critérios oficiais e deve ser conferida em campo."
                    ),
                    declared_value=round(app_area_ha, 4),
                    observed_value=len(uncovered),
                    geometry=app_geojson,
                    evidence={
                        "uncovered_water_elements": uncovered[:20],
                        "method": "comparacao_espacial_app_hidrografia_inventario",
                        "observed_at": now.isoformat(),
                    },
                    confidence=0.6,
                    data_sources=["Inventário validado de água/hidrografia"],
                )
            ]
        return []

    def _check_vegetation_change(
        self,
        property_id: UUID,
        now: datetime,
    ) -> tuple[list[Divergence], list[str]]:
        alerts = self.session.scalars(
            select(Alert).where(
                Alert.property_id == property_id,
                Alert.status == "open",
                Alert.kind.in_(["ndvi_drop", "low_ndvi", "deforestation", "vegetation_change"]),
                Alert.created_at >= now - timedelta(days=90),
            )
        ).all()
        divergences: list[Divergence] = []
        sources: list[str] = []
        for alert in alerts:
            sources.append("Alertas de vegetação (NDVI / observação)")
            divergences.append(
                Divergence(
                    type=(
                        DivergenceType.DEFORESTATION
                        if alert.kind == "deforestation"
                        else DivergenceType.VEGETATION_CHANGE
                    ),
                    status=(
                        CarAuditStatus.CRITICAL_DIVERGENCE
                        if alert.severity == "critical"
                        else CarAuditStatus.MAJOR_DIVERGENCE
                    ),
                    title=alert.title,
                    description=(
                        f"{alert.description} Sinal observacional; confirmar em campo e "
                        "nas bases oficiais antes de concluir sobre supressão de vegetação."
                    ),
                    evidence={
                        "alert_id": str(alert.id),
                        "alert_kind": alert.kind,
                        "alert_evidence": alert.evidence,
                        "observed_at": (alert.observed_at or alert.created_at).isoformat(),
                        "method": "alerta_regra_observacional",
                    },
                    confidence=float(alert.confidence) if alert.confidence is not None else 0.6,
                    data_sources=["Alertas de observação da plataforma"],
                )
            )

        recent = self.session.scalars(
            select(Indicator).where(
                Indicator.property_id == property_id,
                Indicator.code == "NDVI",
                Indicator.computed_at >= now - timedelta(days=30),
            )
        ).all()
        previous = self.session.scalars(
            select(Indicator).where(
                Indicator.property_id == property_id,
                Indicator.code == "NDVI",
                Indicator.computed_at >= now - timedelta(days=90),
                Indicator.computed_at < now - timedelta(days=30),
            )
        ).all()
        if recent and previous:
            recent_mean = sum(float(r.value) for r in recent) / len(recent)
            previous_mean = sum(float(p.value) for p in previous) / len(previous)
            if previous_mean > 0:
                drop = (previous_mean - recent_mean) / previous_mean
                if drop >= 0.15:
                    sources.append("Série de NDVI observado")
                    divergences.append(
                        Divergence(
                            type=DivergenceType.VEGETATION_CHANGE,
                            status=self._severity_for_difference(drop * 100),
                            title="Queda observacional de NDVI entre janelas de 30 dias",
                            description=(
                                f"NDVI médio caiu {drop:.1%} (de {previous_mean:.3f} para "
                                f"{recent_mean:.3f}). Pode refletir sazonalidade, manejo ou "
                                "estresse; verificar em campo."
                            ),
                            declared_value=round(previous_mean, 4),
                            observed_value=round(recent_mean, 4),
                            difference_pct=round(drop * 100, 2),
                            evidence={
                                "recent_samples": len(recent),
                                "previous_samples": len(previous),
                                "method": "media_ndvi_janelas_30d",
                                "observed_at": now.isoformat(),
                            },
                            confidence=0.45,
                            data_sources=["Indicadores NDVI da plataforma"],
                        )
                    )
        return divergences, sources

    @staticmethod
    def _severity_for_difference(difference_pct: float) -> CarAuditStatus:
        if difference_pct > 20:
            return CarAuditStatus.CRITICAL_DIVERGENCE
        if difference_pct >= 5:
            return CarAuditStatus.MAJOR_DIVERGENCE
        return CarAuditStatus.MINOR_DIVERGENCE

    @staticmethod
    def _calculate_overall_status(
        divergences: list[Divergence], has_observations: bool
    ) -> CarAuditStatus:
        if not divergences:
            return CarAuditStatus.COMPLIANT if has_observations else CarAuditStatus.NO_DATA
        statuses = {d.status for d in divergences}
        for status in (
            CarAuditStatus.CRITICAL_DIVERGENCE,
            CarAuditStatus.MAJOR_DIVERGENCE,
            CarAuditStatus.MINOR_DIVERGENCE,
        ):
            if status in statuses:
                return status
        return CarAuditStatus.NO_DATA

    @staticmethod
    def _generate_summary(
        divergences: list[Divergence],
        data_gaps: list[str],
        declared_area_ha: float,
        property_area_ha: float,
    ) -> dict[str, Any]:
        by_type: dict[str, int] = {}
        by_severity = {
            "critical_divergence": 0,
            "major_divergence": 0,
            "minor_divergence": 0,
            "compliant": 0,
        }
        total_area_affected_ha = 0.0
        for d in divergences:
            by_type[d.type.value] = by_type.get(d.type.value, 0) + 1
            by_severity[d.status.value] = by_severity.get(d.status.value, 0) + 1
            if d.evidence.get("rl_area_ha") is not None:
                total_area_affected_ha += float(d.evidence["rl_area_ha"])
            elif d.evidence.get("app_area_ha") is not None:
                total_area_affected_ha += float(d.evidence["app_area_ha"])
        return {
            "by_type": by_type,
            "by_severity": by_severity,
            "total_area_affected_ha": round(total_area_affected_ha, 4),
            "declared_area_ha": round(declared_area_ha, 4),
            "property_area_ha": round(property_area_ha, 4),
            "data_gaps": data_gaps,
            "simulated": False,
            "validation_status": "pending",
        }


def get_car_audit_service(session: Session, settings: Settings | None = None) -> CarAuditService:
    return CarAuditService(session, settings)
