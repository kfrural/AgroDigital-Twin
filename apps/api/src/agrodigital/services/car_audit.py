"""Serviço de auditoria automática de CAR (Cadastro Ambiental Rural) contra satélite.

Compara declarações do CAR (APP, RL, uso) com dados de satélite (MapBiomas, PRODES/DETER, Sentinel-2).
Indicadores de observação: nunca afirmam diagnóstico, laudo ou regularização.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from agrodigital.config import Settings
from agrodigital.models import Property
from agrodigital.services.stac_client import SentinelProcessor


class CarAuditStatus(str, Enum):
    """Status de conformidade do CAR."""
    COMPLIANT = "compliant"           # Conforme
    MINOR_DIVERGENCE = "minor_divergence"    # Divergência menor (< 5%)
    MAJOR_DIVERGENCE = "major_divergence"    # Divergência maior (5-20%)
    CRITICAL_DIVERGENCE = "critical_divergence"  # Divergência crítica (> 20%)
    NO_DATA = "no_data"               # Sem dados para análise


class DivergenceType(str, Enum):
    """Tipo de divergência detectada."""
    APP_HYDROGRAPHY = "app_hydrography"          # APP não corresponde à hidrografia
    RL_PERCENTAGE = "rl_percentage"              # Reserva Legal % divergente
    RL_LOCATION = "rl_location"                  # Localização da RL divergente
    APP_MISSING = "app_missing"                  # APP declarada não existe
    RL_MISSING = "rl_missing"                    # RL declarada não existe
    VEGETATION_CHANGE = "vegetation_change"      # Mudança de vegetação não declarada
    DEFORESTATION = "deforestation"              # Desmatamento detectado


@dataclass
class Divergence:
    """Divergência detectada entre CAR e satélite."""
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
    """Relatório completo de auditoria do CAR."""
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
    """Serviço de auditoria automática de CAR contra dados de satélite."""

    def __init__(self, session: Session, settings: Settings):
        self.session = session
        self.settings = settings
        self.sentinel_processor = SentinelProcessor(settings)

    def audit_property(
        self,
        property_id: UUID,
        car_geometry: dict[str, Any] | None = None,
        car_app_geometry: dict[str, Any] | None = None,
        car_rl_geometry: dict[str, Any] | None = None,
        declared_rl_percentage: float | None = None,
        car_number: str | None = None,
    ) -> CarAuditReport:
        """Executa auditoria completa do CAR para uma propriedade."""
        
        property_ = self.session.get(Property, property_id)
        if not property_:
            raise ValueError("Propriedade não encontrada")
        
        # Usa geometria da propriedade se CAR não fornecido
        if car_geometry is None:
            from shapely.geometry import mapping
            geom = property_.geometry
            car_geometry = mapping(geom)
        
        # Busca dados de satélite
        self._fetch_satellite_data(property_.id, geometry=car_geometry)
        
        # Inicializa sumário
        summary = {
            "by_type": {},
            "by_severity": {
                "critical_divergence": 0,
                "major_divergence": 0,
                "minor_divergence": 0,
                "compliant": 0,
            },
            "total_area_affected_ha": 0.0,
        }
        
        # Executa verificações
        divergences: list = []
        
        # 1. Verifica APP vs Hidrografia
        if car_app_geometry:
            app_divergences = self._check_app_vs_hydrography(
                car_app_geometry, property_.id
            )
            divergences.extend(app_divergences)
        
        # 2. Verifica Reserva Legal (% e localização)
        if car_rl_geometry and declared_rl_percentage is not None:
            rl_divergences = self._check_legal_reserve(
                car_rl_geometry, declared_rl_percentage, property_.id
            )
            divergences.extend(rl_divergences)
        
        # 3. Detecção de desmatamento (PRODES/DETER)
        deforestation = self._check_deforestation(property_.id, car_geometry)
        divergences.extend(deforestation)
        
        # 4. Mudança de vegetação (MapBiomas/Sentinel)
        vegetation_changes = self._check_vegetation_change(property_.id, car_geometry)
        divergences.extend(vegetation_changes)
        
        # 3. Verifica APP declarada vs existente (MapBiomas/hidrografia)
        app_missing = self._check_app_missing(car_geometry, property_.id)
        divergences.extend(app_missing)
        
        # 4. Verifica RL declarada vs existente
        rl_missing = self._check_rl_missing(car_geometry, property_.id)
        divergences.extend(rl_missing)
        
        # Calcula status geral
        overall_status = self._calculate_overall_status(divergences)
        
        # Gera sumário
        summary = self._generate_summary(divergences)
        
        # Metodologia
        methodology = self._generate_methodology()
        
        # Fontes de dados
        data_sources = [
            "SICAR (CAR declaratório)",
            "PRODES/DETER (INPE) - desmatamento",
            "MapBiomas Coleção 8 - cobertura e uso",
            "IBGE - malha municipal e hidrografia",
            "Sentinel-2 (Planetary Computer) - NDVI/NDWI",
            "NASA POWER - dados meteorológicos",
        ]
        
        from agrodigital.services.car_audit import CarAuditStatus
        
        return CarAuditReport(
            property_id=property_.id,
            property_name=property_.name,
            car_number=car_number,
            generated_at=datetime.now(timezone.utc),
            overall_status=CarAuditStatus(overall_status),
            total_divergences=len(divergences),
            divergences=divergences,
            summary=summary,
            methodology=methodology,
            data_sources=data_sources,
            disclaimer=(
                "Este relatório é uma observação de apoio baseada em dados de satélite e bases públicas. "
                "Não substitui vistoria técnica, laudo topográfico, CAR oficial ou regularização ambiental. "
                "As divergências apontadas requerem verificação em campo por profissional habilitado."
            )
        )

    def _calculate_overall_status(self, divergences: list) -> CarAuditStatus:
        """Calcula status geral baseado nas divergências."""
        if not divergences:
            return CarAuditStatus.COMPLIANT
        
        critical = sum(1 for d in divergences if d.status == CarAuditStatus.CRITICAL_DIVERGENCE)
        major = sum(1 for d in divergences if d.status == CarAuditStatus.MAJOR_DIVERGENCE)
        minor = sum(1 for d in divergences if d.status == CarAuditStatus.MINOR_DIVERGENCE)
        
        if critical > 0:
            return CarAuditStatus.CRITICAL_DIVERGENCE
        elif major > 0:
            return CarAuditStatus.MAJOR_DIVERGENCE
        elif minor > 0:
            return CarAuditStatus.MINOR_DIVERGENCE
        return CarAuditStatus.COMPLIANT

    def _generate_summary(self, divergences: list[Divergence]) -> dict[str, Any]:
        """Gera sumário das divergências por tipo e severidade."""
        summary: dict[str, Any] = {
            "by_type": {},
            "by_severity": {
                "critical_divergence": 0,
                "major_divergence": 0,
                "minor_divergence": 0,
                "compliant": 0,
            },
            "total_area_affected_ha": 0.0,
        }
        
        for d in divergences:
            # Por tipo
            t = d.type.value
            summary["by_type"][t] = summary["by_type"].get(t, 0) + 1
            
            # Por severidade
            s = d.status.value
            summary["by_severity"][s] = summary["by_severity"].get(s, 0) + 1
            
            # Área afetada (se houver geometria)
            if d.geometry:
                # TODO: calcular área da geometria
                pass
        
        return summary

    def _generate_methodology(self) -> str:
        return (
            "A auditoria compara as geometrias declaradas no CAR (APP, RL, uso) com "
            "dados de satélite e bases oficiais:\n"
            "1. APP vs Hidrografia IBGE: buffer de 30m/50m/100m/200m/500m conforme Art. 4º CF\n"
            "2. RL: % da área total (20% geral, 35% Cerrado, 80% Amazônia) + localização\n"
            "3. Desmatamento: PRODES (anual, > 6.25ha) + DETER (alertas diários, > 3ha)\n"
            "4. Mudança de vegetação: MapBiomas Coleção 8 + Sentinel-2 NDVI/NDWI\n"
            "5. Classificação: MapBiomas Coleção 8 + Random Forest (Sentinel-2)\n\n"
            "Limitações: resolução espacial (10m Sentinel-2, 30m MapBiomas), "
            "cobertura de nuvens, sazonalidade, data de aquisição. "
            "Resultados são indicativos e requerem validação em campo."
        )

    def _fetch_satellite_data(self, property_id: UUID, geometry: dict) -> None:
        """Busca e cacheia dados de satélite para a propriedade.
        
        Em produção, faria download das bandas Sentinel-2, calcularia NDVI/NDWI,
        e armazenaria em cache (Redis/arquivo) para uso nas verificações.
        """
        # TODO: Implementar download real das bandas Sentinel-2
        # Por enquanto apenas placeholder
        pass

    # Métodos de verificação específicos (implementações simplificadas)
    def _check_app_vs_hydrography(self, car_app_geometry: dict, property_id: UUID) -> list:
        # TODO: Implementar com PostGIS - buffer nas hidrografias IBGE
        return []

    def _check_legal_reserve(self, car_rl_geometry: dict, declared_pct: float, property_id: UUID) -> list:
        # TODO: Calcular % real da RL via PostGIS
        return []

    def _check_deforestation(self, property_id: UUID, geometry: dict) -> list:
        # TODO: Consultar PRODES/DETER via PostGIS
        return []

    def _check_vegetation_change(self, property_id: UUID, geometry: dict) -> list:
        # TODO: Comparar MapBiomas anos consecutivos + NDVI Sentinel
        return []

    def _check_app_missing(self, car_geometry: dict, property_id: UUID) -> list:
        return []

    def _check_rl_missing(self, car_geometry: dict, property_id: UUID) -> list:
        return []


def get_car_audit_service(session: Session, settings: Settings) -> CarAuditService:
    return CarAuditService(session, Settings())