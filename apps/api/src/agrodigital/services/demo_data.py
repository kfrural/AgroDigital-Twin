"""Criação de propriedade demonstrativa com dados explicitamente simulados."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import UUID

from geoalchemy2.shape import from_shape
from shapely.geometry import box, mapping, shape
from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.models import (
    Alert,
    DataSource,
    Indicator,
    Property,
    TerrainSnapshot,
    TerritoryElement,
)
from agrodigital.services.geometry import area_hectares, perimeter_meters, validate_polygon

SOURCE_NAME = "simulado"
DISCLAIMER = (
    "Dados simulados para demonstração. Não representam levantamento real, "
    "diagnóstico agronômico, laudo ou regularização ambiental."
)

DEMO_POLYGON = {
    "type": "Polygon",
    "coordinates": [
        [
            [-43.9400, -19.9200],
            [-43.9300, -19.9200],
            [-43.9300, -19.9100],
            [-43.9400, -19.9100],
            [-43.9400, -19.9200],
        ]
    ],
}


def _simulated_source(session: Session, owner_id: UUID) -> DataSource:
    source = session.scalar(select(DataSource).where(DataSource.name == SOURCE_NAME))
    if source is None:
        source = DataSource(
            name=SOURCE_NAME,
            source_type="simulated",
            license="simulado",
            acquired_at=datetime.now(timezone.utc),
            metadata_={"simulated": True, "disclaimer": DISCLAIMER},
            validation_status="pending",
            created_by=owner_id,
        )
        session.add(source)
        session.flush()
    return source


def _demo_terrain_payload(property_id: UUID, now: datetime) -> dict[str, object]:
    timestamp = now.isoformat()
    return {
        "property_id": str(property_id),
        "status": "ok",
        "stale": False,
        "generated_at": timestamp,
        "sources": [
            {
                "name": "Insumo simulado para demonstração",
                "url": "https://example.invalid/simulado",
                "license": "simulado",
                "fetched_at": timestamp,
                "method": "gerado para demonstração",
                "simulated": True,
            }
        ],
        "topography": {
            "samples": [
                {"longitude": -43.9375, "latitude": -19.9175, "elevation_m": 812},
                {"longitude": -43.9335, "latitude": -19.9165, "elevation_m": 824},
                {"longitude": -43.9360, "latitude": -19.9130, "elevation_m": 818},
                {"longitude": -43.9320, "latitude": -19.9120, "elevation_m": 806},
            ],
            "min_elevation_m": 806,
            "max_elevation_m": 824,
            "mean_elevation_m": 815.0,
            "relief_m": 18,
            "sample_count": 4,
            "method": "simulado",
            "validation_status": "pending",
            "simulated": True,
        },
        "vegetation": {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "id": "demo-vegetacao-1",
                    "properties": {"class": "vegetação nativa simulada", "source": "simulado", "simulated": True},
                    "geometry": mapping(box(-43.9390, -19.9190, -43.9365, -19.9160)),
                },
                {
                    "type": "Feature",
                    "id": "demo-vegetacao-2",
                    "properties": {"class": "vegetação ripária simulada", "source": "simulado", "simulated": True},
                    "geometry": mapping(box(-43.9330, -19.9140, -43.9310, -19.9110)),
                },
            ],
        },
        "water": {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "id": "demo-agua-1",
                    "properties": {"class": "açude simulado", "source": "simulado", "simulated": True},
                    "geometry": mapping(box(-43.9348, -19.9158, -43.9335, -19.9145)),
                }
            ],
        },
        "buildings": {"type": "FeatureCollection", "features": []},
        "limitations": [DISCLAIMER],
    }


def create_demo_property(session: Session, owner_id: UUID) -> Property:
    now = datetime.now(timezone.utc)
    polygon = validate_polygon(shape(DEMO_POLYGON))
    source = _simulated_source(session, owner_id)

    property_ = Property(
        owner_id=owner_id,
        name="Propriedade demo (simulada)",
        geometry=from_shape(polygon, srid=4326),
        area_ha=Decimal(str(round(area_hectares(polygon), 4))),
        perimeter_m=Decimal(str(round(perimeter_meters(polygon), 2))),
        municipality="Belo Horizonte",
        state="MG",
        activities=["agricultura", "pecuária"],
        geometry_source="simulado",
        validation_status="pending",
        created_by=owner_id,
    )
    session.add(property_)
    session.flush()

    element_specs = [
        ("lavoura", "Lavoura simulada", mapping(box(-43.9385, -19.9185, -43.9340, -19.9135))),
        ("pastagem", "Pastagem simulada", mapping(box(-43.9340, -19.9185, -43.9310, -19.9135))),
        ("casa", "Sede simulada", mapping(box(-43.9375, -19.9125, -43.9370, -19.9120))),
        ("water", "Açude simulado", mapping(box(-43.9348, -19.9158, -43.9335, -19.9145))),
        ("fence", "Cerca simulada", mapping(box(-43.9380, -19.9115, -43.9320, -19.9113))),
    ]
    elements = [
        TerritoryElement(
            property_id=property_.id,
            source_id=source.id,
            category=category,
            name=name,
            geometry=from_shape(shape(geom), srid=4326),
            attributes={"simulated": True, "source": "simulado", "cloud_cover_percent": 10},
            confidence=Decimal("0.6500"),
            detection_method="simulado_para_demonstracao",
            observed_at=now,
            validation_status="pending_confirmation",
            created_by=owner_id,
        )
        for category, name, geom in element_specs
    ]
    session.add_all(elements)
    session.flush()

    indicators = []
    for days_ago, ndvi, ndwi in [
        (84, 0.42, -0.18),
        (70, 0.47, -0.15),
        (56, 0.51, -0.12),
        (42, 0.55, -0.09),
        (28, 0.58, -0.06),
        (14, 0.61, -0.03),
    ]:
        computed_at = now - timedelta(days=days_ago)
        for code, value in [("NDVI", ndvi), ("NDWI", ndwi)]:
            indicators.append(
                Indicator(
                    property_id=property_.id,
                    source_id=source.id,
                    code=code,
                    value=value,
                    unit="ratio",
                    period_start=computed_at - timedelta(days=7),
                    period_end=computed_at,
                    method="indicador_simulado_para_demonstracao",
                    computed_at=computed_at,
                    validation_status="pending",
                    created_by=owner_id,
                )
            )
    session.add_all(indicators)

    session.add_all(
        [
            Alert(
                property_id=property_.id,
                kind="drought",
                severity="warning",
                title="Sinal observacional simulado de déficit hídrico",
                description=(
                    "Exemplo simulado de alerta para demonstração de rastreabilidade. "
                    + DISCLAIMER
                ),
                evidence={"source": "simulado", "simulated": True, "method": "indicador_simulado"},
                confidence=Decimal("0.6000"),
                observed_at=now,
                status="open",
                recommended_action="Conferir dados reais antes de qualquer decisão de manejo.",
                validation_status="pending",
                created_by=owner_id,
            ),
            Alert(
                property_id=property_.id,
                kind="car_signal",
                severity="info",
                title="Sinal simulado de conferência de áreas",
                description=(
                    "Exemplo simulado de sobreposição para demonstração de auditoria. "
                    + DISCLAIMER
                ),
                evidence={"source": "simulado", "simulated": True, "method": "inventario_simulado"},
                confidence=Decimal("0.5500"),
                observed_at=now,
                status="open",
                recommended_action="Comparar com o CAR oficial e validar em campo.",
                validation_status="pending",
                created_by=owner_id,
            ),
        ]
    )

    session.add(
        TerrainSnapshot(
            property_id=property_.id,
            payload=_demo_terrain_payload(property_.id, now),
            fetched_at=now,
            expires_at=now + timedelta(days=30),
            created_by=owner_id,
        )
    )
    session.commit()
    return property_
