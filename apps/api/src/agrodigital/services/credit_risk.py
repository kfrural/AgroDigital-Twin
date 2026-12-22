"""Serviço de apoio à avaliação de risco de crédito rural (clima × jurídico).

Combina sinais observados de clima, vegetação e situação cadastral/elementos da
propriedade para produzir um indicador de atenção. Não é análise de crédito,
laudo jurídico nem decisão de concessão.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.models import Alert, Indicator, Property, TerritoryElement

DISCLAIMER = (
    "Indicador de observação e apoio à decisão, construído com sinais climáticos e "
    "informações cadastrais disponíveis na plataforma. Não constitui análise de "
    "crédito, laudo jurídico, certidão, vistoria ou recomendação de concessão. "
    "Verificar fontes oficiais (SICAR, PRODES/DETER, IBAMA, consultas cartorárias e "
    "burocráticas) antes de qualquer decisão."
)

METHODOLOGY = (
    "Score ponderado de 0 a 100: clima e vegetação (até 60 pontos) + situação "
    "cadastral/jurídica observada (até 40 pontos). Fatores climáticos usam alertas "
    "abertos e indicadores dos últimos 90 dias; fatores jurídicos usam ausência de "
    "vínculo CAR informado, elementos pendentes de validação e alertas de divergência "
    "CAR. Lacunas de dados são listadas explicitamente e reduzem a confiança."
)


@dataclass
class RiskFactor:
    category: str
    code: str
    severity: str
    title: str
    description: str
    weight: float
    origin: str
    observed_at: datetime | None
    method: str
    confidence: float
    validation_status: str = "pending"


@dataclass
class CreditRiskAssessment:
    property_id: UUID
    property_name: str
    generated_at: datetime
    score: float
    level: str
    confidence: float
    simulated: bool
    climate_score: float
    legal_score: float
    factors: list[RiskFactor] = field(default_factory=list)
    data_sources: list[str] = field(default_factory=list)
    data_gaps: list[str] = field(default_factory=list)
    methodology: str = METHODOLOGY
    disclaimer: str = DISCLAIMER


class CreditRiskService:
    def __init__(self, session: Session):
        self.session = session

    def assess(self, property_id: UUID, car_number: str | None = None) -> CreditRiskAssessment:
        property_ = self.session.get(Property, property_id)
        if property_ is None:
            raise ValueError("Propriedade não encontrada")

        now = datetime.now(timezone.utc)
        factors: list[RiskFactor] = []
        data_sources: list[str] = []
        data_gaps: list[str] = []

        climate_score = self._collect_climate(property_, now, factors, data_sources, data_gaps)
        legal_score, has_car = self._collect_legal(
            property_, now, car_number, factors, data_sources, data_gaps
        )

        climate_score = min(60.0, climate_score)
        legal_score = min(40.0, legal_score)
        score = round(climate_score + legal_score, 2)

        if score >= 70:
            level = "critical"
        elif score >= 45:
            level = "high"
        elif score >= 20:
            level = "moderate"
        else:
            level = "low"

        evidence_count = len(data_sources)
        confidence = round(max(0.25, min(0.85, 0.35 + 0.1 * evidence_count - 0.05 * len(data_gaps))), 2)
        simulated = len(data_sources) <= 1 and not has_car

        return CreditRiskAssessment(
            property_id=property_.id,
            property_name=property_.name,
            generated_at=now,
            score=score,
            level=level,
            confidence=confidence,
            simulated=simulated,
            climate_score=round(climate_score, 2),
            legal_score=round(legal_score, 2),
            factors=factors,
            data_sources=sorted(set(data_sources)),
            data_gaps=data_gaps,
        )

    def _collect_climate(
        self,
        property_: Property,
        now: datetime,
        factors: list[RiskFactor],
        data_sources: list[str],
        data_gaps: list[str],
    ) -> float:
        alerts = self.session.scalars(
            select(Alert).where(
                Alert.property_id == property_.id,
                Alert.status == "open",
                Alert.created_at >= now - timedelta(days=90),
            )
        ).all()
        if not alerts:
            data_gaps.append(
                "Sem alertas climáticos abertos nos últimos 90 dias; execute a avaliação de alertas para atualizar."
            )

        weights = {
            "drought": 14.0,
            "ndvi_drop": 10.0,
            "low_ndvi": 12.0,
            "frost_risk": 16.0,
            "high_temperature": 10.0,
            "excessive_rain": 10.0,
        }
        score = 0.0
        for alert in alerts:
            severity_factor = 1.0 if alert.severity == "critical" else 0.7
            weight = weights.get(alert.kind, 6.0) * severity_factor
            score += weight
            if "alertas" not in data_sources:
                data_sources.append("Alertas da plataforma (regras observacionais)")
            factors.append(
                RiskFactor(
                    category="climate",
                    code=alert.kind,
                    severity=alert.severity,
                    title=alert.title,
                    description=alert.description,
                    weight=round(weight, 2),
                    origin="AlertService / indicadores observados",
                    observed_at=alert.observed_at or alert.created_at,
                    method="regra_configuravel",
                    confidence=float(alert.confidence) if alert.confidence is not None else 0.6,
                    validation_status=alert.validation_status,
                )
            )

        indicators = self.session.scalars(
            select(Indicator).where(
                Indicator.property_id == property_.id,
                Indicator.code.in_(["DEFICIT", "RAINFALL"]),
                Indicator.computed_at >= now - timedelta(days=90),
            )
        ).all()
        deficits = [float(i.value) for i in indicators if i.code == "DEFICIT"]
        if deficits:
            data_sources.append("Indicadores climáticos (INMET / NASA POWER)")
            max_deficit = max(deficits)
            if max_deficit > 100:
                weight = 12.0
                score += weight
                factors.append(
                    RiskFactor(
                        category="climate",
                        code="water_deficit",
                        severity="warning",
                        title="Déficit hídrico observado",
                        description=(
                            f"Déficit hídrico máximo de {max_deficit:.1f} mm nos últimos 90 dias. "
                            "Sinal de estresse hídrico para acompanhamento."
                        ),
                        weight=weight,
                        origin="Indicadores climáticos da propriedade",
                        observed_at=max(i.computed_at for i in indicators if i.code == "DEFICIT"),
                        method="agregacao_indicadores",
                        confidence=0.7,
                    )
                )
        else:
            data_gaps.append("Sem série de déficit hídrico/pluviometria nos últimos 90 dias.")

        return score

    def _collect_legal(
        self,
        property_: Property,
        now: datetime,
        car_number: str | None,
        factors: list[RiskFactor],
        data_sources: list[str],
        data_gaps: list[str],
    ) -> tuple[float, bool]:
        score = 0.0
        has_car = bool(car_number)

        if not car_number:
            weight = 12.0
            score += weight
            factors.append(
                RiskFactor(
                    category="legal",
                    code="car_not_informed",
                    severity="warning",
                    title="Número do CAR não informado",
                    description=(
                        "Não há número de CAR associado à análise. A ausência de vínculo "
                        "declaratório não comprova irregularidade, mas limita a conferência."
                    ),
                    weight=weight,
                    origin="Dados informados pelo usuário",
                    observed_at=now,
                    method="verificacao_campo_opcional",
                    confidence=0.8,
                    validation_status="pending_confirmation",
                )
            )
            data_gaps.append("Número do CAR não informado; não foi possível cruzar com SICAR.")
        else:
            data_sources.append("CAR informado pelo usuário (declaratório)")

        elements = self.session.scalars(
            select(TerritoryElement).where(TerritoryElement.property_id == property_.id)
        ).all()
        pending = [e for e in elements if e.validation_status == "pending_confirmation"]
        if pending:
            weight = min(10.0, 2.0 * len(pending))
            score += weight
            data_sources.append("Inventário de elementos da propriedade")
            factors.append(
                RiskFactor(
                    category="legal",
                    code="unvalidated_elements",
                    severity="info",
                    title="Elementos aguardando validação",
                    description=(
                        f"{len(pending)} elemento(s) do inventário ainda não foram validados "
                        "pelo proprietário; áreas e usos declarados podem mudar."
                    ),
                    weight=round(weight, 2),
                    origin="Inventário de elementos",
                    observed_at=now,
                    method="contagem_status_validacao",
                    confidence=0.8,
                    validation_status="pending_confirmation",
                )
            )

        car_alerts = self.session.scalars(
            select(Alert).where(
                Alert.property_id == property_.id,
                Alert.status == "open",
                Alert.kind.like("car_%"),
            )
        ).all()
        for alert in car_alerts:
            weight = 16.0 if alert.severity == "critical" else 10.0
            score += weight
            if "Auditoria CAR" not in data_sources:
                data_sources.append("Auditoria CAR (observação por satélite)")
            factors.append(
                RiskFactor(
                    category="legal",
                    code=alert.kind,
                    severity=alert.severity,
                    title=alert.title,
                    description=alert.description,
                    weight=weight,
                    origin="Auditoria CAR / sinais de satélite",
                    observed_at=alert.observed_at or alert.created_at,
                    method="comparacao_geometrica_observacional",
                    confidence=float(alert.confidence) if alert.confidence is not None else 0.6,
                    validation_status=alert.validation_status,
                )
            )

        if property_.validation_status != "validated":
            data_gaps.append("Geometria da propriedade ainda não marcada como validada.")

        data_gaps.extend(
            [
                "Consultas oficiais de embargos IBAMA, PRODES/DETER e certidões não são executadas automaticamente.",
                "Histórico de crédito rural e capacidade de pagamento não estão integrados.",
            ]
        )
        return score, has_car


def get_credit_risk_service(session: Session) -> CreditRiskService:
    return CreditRiskService(session)
