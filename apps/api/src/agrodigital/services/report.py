"""Geração de relatório observacional exportável da propriedade."""
from __future__ import annotations

import html
import json
import re
import unicodedata
from datetime import date, datetime, timezone
from typing import Any, cast

from geoalchemy2.shape import to_shape
from geoalchemy2.types import WKBElement
from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.models import Alert, DataSource, Indicator, Property, TerrainSnapshot, TerritoryElement

DISCLAIMER = (
    "Relatório de observação e apoio à conferência. Não constitui diagnóstico "
    "agronômico, laudo técnico, estimativa de produtividade, rutina sanitária "
    "ou regularização ambiental."
)


def build_report_data(session: Session, property_: Property) -> dict[str, Any]:
    elements = session.scalars(
        select(TerritoryElement)
        .where(TerritoryElement.property_id == property_.id)
        .order_by(TerritoryElement.created_at)
    ).all()
    indicators = session.scalars(
        select(Indicator)
        .where(Indicator.property_id == property_.id)
        .order_by(Indicator.computed_at.desc())
    ).all()
    alerts = session.scalars(
        select(Alert)
        .where(Alert.property_id == property_.id)
        .order_by(Alert.observed_at.desc())
    ).all()
    terrain = session.scalar(
        select(TerrainSnapshot).where(TerrainSnapshot.property_id == property_.id)
    )
    sources = session.scalars(
        select(DataSource).where(DataSource.id.in_([e.source_id for e in elements if e.source_id]))
    ).all()

    terrain_payload: dict[str, Any] = (
        terrain.payload if terrain and isinstance(terrain.payload, dict) else {}
    )
    terrain_sources_raw = terrain_payload.get("sources")
    terrain_sources = terrain_sources_raw if isinstance(terrain_sources_raw, list) else []
    terrain_limitations_raw = terrain_payload.get("limitations")
    terrain_limitations = (
        terrain_limitations_raw if isinstance(terrain_limitations_raw, list) else []
    )
    source_names = sorted(
        {source.name for source in sources}
        | {
            str(item.get("name"))
            for item in terrain_sources
            if isinstance(item, dict) and item.get("name")
        }
        | {property_.geometry_source}
    )
    limitations = [
        DISCLAIMER,
        "Somente dados registrados para esta propriedade são exibidos; sem inferências externas não rastreadas.",
        *(
            str(item)
            for item in terrain_limitations
            if isinstance(item, str) and item not in (DISCLAIMER,)
        ),
    ]

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "property": property_,
        "elements": elements,
        "indicators": indicators,
        "alerts": alerts,
        "terrain": terrain_payload if isinstance(terrain_payload, dict) else {},
        "metadata": {
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "disclaimer": DISCLAIMER,
            "sources": source_names,
            "limitations": limitations,
            "property_id": str(property_.id),
            "property_name": property_.name,
            "validation_status": property_.validation_status,
            "simulated": property_.geometry_source == "simulado",
        },
    }


def generate_geojson_report(property_: Property, data: dict[str, Any]) -> dict[str, Any]:
    geometry = to_shape(cast(WKBElement, property_.geometry))
    features: list[dict[str, Any]] = [
        {
            "type": "Feature",
            "id": str(property_.id),
            "geometry": json.loads(json.dumps(geometry.__geo_interface__)),
            "properties": {
                "kind": "property",
                "name": property_.name,
                "municipality": property_.municipality,
                "state": property_.state,
                "area_ha": float(property_.area_ha),
                "perimeter_m": float(property_.perimeter_m),
                "geometry_source": property_.geometry_source,
                "validation_status": property_.validation_status,
                "created_at": property_.created_at.isoformat() if property_.created_at else None,
            },
        }
    ]
    for element in data["elements"]:
        features.append(
            {
                "type": "Feature",
                "id": str(element.id),
                "geometry": json.loads(
                    json.dumps(to_shape(cast(WKBElement, element.geometry)).__geo_interface__)
                ),
                "properties": {
                    "kind": "element",
                    "category": element.category,
                    "name": element.name,
                    "attributes": element.attributes,
                    "confidence": float(element.confidence) if element.confidence is not None else None,
                    "detection_method": element.detection_method,
                    "observed_at": element.observed_at.isoformat() if element.observed_at else None,
                    "validation_status": element.validation_status,
                },
            }
        )
    return {
        "type": "FeatureCollection",
        "features": features,
        "metadata": data["metadata"],
    }


def _escape(value: Any) -> str:
    return html.escape("" if value is None else str(value))


def _table(headers: list[str], rows: list[list[Any]]) -> str:
    head = "".join(f"<th scope='col'>{_escape(header)}</th>" for header in headers)
    body = "".join(
        "<tr>" + "".join(f"<td>{_escape(cell)}</td>" for cell in row) + "</tr>"
        for row in rows
    )
    return f"<table><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table>"


def generate_html_report(property_: Property, data: dict[str, Any]) -> str:
    metadata = data["metadata"]
    element_rows = [
        [
            element.name or element.category,
            element.category,
            element.detection_method or "—",
            element.attributes.get("source", "—"),
            element.validation_status,
        ]
        for element in data["elements"]
    ]
    indicator_rows = [
        [
            indicator.code,
            indicator.value,
            indicator.unit,
            indicator.method or "—",
            indicator.computed_at.isoformat(),
            indicator.validation_status,
        ]
        for indicator in data["indicators"]
    ]
    alert_rows = [
        [
            alert.severity,
            alert.title,
            alert.description,
            alert.evidence.get("source", "—"),
            alert.validation_status,
        ]
        for alert in data["alerts"]
    ]
    sources = "".join(f"<li>{_escape(source)}</li>" for source in metadata["sources"])
    limitations = "".join(f"<li>{_escape(item)}</li>" for item in metadata["limitations"])
    summary = (
        f"Gerado em {_escape(metadata['generated_at'])} · "
        f"Área {float(property_.area_ha):.2f} ha · "
        f"Perímetro {float(property_.perimeter_m):.0f} m · "
        f"Município {_escape(property_.municipality)}/{_escape(property_.state)}"
    )
    elements_section = (
        _table(["Nome", "Categoria", "Método", "Origem", "Validação"], element_rows)
        if element_rows
        else "<p>Nenhum elemento registrado.</p>"
    )
    indicators_section = (
        _table(
            ["Código", "Valor", "Unidade", "Método", "Calculado em", "Validação"],
            indicator_rows,
        )
        if indicator_rows
        else "<p>Nenhum indicador registrado.</p>"
    )
    alerts_section = (
        _table(["Severidade", "Título", "Descrição", "Origem", "Validação"], alert_rows)
        if alert_rows
        else "<p>Nenhum alerta registrado.</p>"
    )
    return f"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Relatório observacional - {_escape(property_.name)}</title>
<style>
body {{ font-family: system-ui, sans-serif; max-width: 900px; margin: 24px auto; color: #1d2a22; line-height: 1.5; }}
h1, h2 {{ font-weight: 600; }}
table {{ width: 100%; border-collapse: collapse; margin: 12px 0 24px; font-size: 14px; }}
th, td {{ padding: 6px 8px; border-bottom: 1px solid #d7ded9; text-align: left; }}
th {{ font-size: 12px; text-transform: uppercase; letter-spacing: .04em; }}
.disclaimer {{ padding: 12px; border: 1px solid #b9c8c0; border-radius: 8px; background: #f3f6f4; }}
@media print {{ body {{ margin: 0; }} }}
</style>
</head>
<body>
<h1>{_escape(property_.name)}</h1>
<p>{summary}</p>
<p class="disclaimer"><strong>Aviso:</strong> {_escape(metadata["disclaimer"])}</p>
<h2>Elementos do território ({len(element_rows)})</h2>
{elements_section}
<h2>Indicadores observados ({len(indicator_rows)})</h2>
{indicators_section}
<h2>Alertas ({len(alert_rows)})</h2>
{alerts_section}
<h2>Origens</h2>
<ul>{sources}</ul>
<h2>Limitações</h2>
<ul>{limitations}</ul>
</body>
</html>
"""


def report_filename(property_: Property, extension: str) -> str:
    normalized = unicodedata.normalize("NFKD", property_.name)
    slug = re.sub(r"[^a-z0-9]+", "-", normalized.encode("ascii", "ignore").decode().lower()).strip("-")
    return f"relatorio-{slug or 'propriedade'}-{date.today().isoformat()}.{extension}"


def generate_report(
    session: Session, property_: Property, format_: str
) -> tuple[str, str]:
    data = build_report_data(session, property_)
    if format_ == "geojson":
        return (
            json.dumps(generate_geojson_report(property_, data), ensure_ascii=False, default=str),
            "application/geo+json",
        )
    return generate_html_report(property_, data), "text/html; charset=utf-8"
