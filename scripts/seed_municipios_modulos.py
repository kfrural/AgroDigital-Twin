"""Popula tabelas municipalities e fiscal_modules a partir de arquivos JSON de referência.

Uso:
    PYTHONPATH=apps/api/src:pipelines python3 scripts/seed_municipios_modulos.py

Lê:
    apps/api/src/agrodigital/data/real/municipalities_mg.geojson
    apps/api/src/agrodigital/data/real/fiscal_modules.json

Grava no banco configurado em DATABASE_URL.
"""
from __future__ import annotations

import json
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from typing import Any
from uuid import uuid4

from geoalchemy2.shape import from_shape
from shapely.geometry import shape
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from agrodigital.models import FiscalModule, Municipality

BASE = Path("apps/api/src/agrodigital/data/real")


def load_municipalities() -> list[dict[str, Any]]:
    geojson = json.loads((BASE / "municipalities_mg.geojson").read_text(encoding="utf-8"))
    records: list[dict[str, Any]] = []
    for feature in geojson.get("features", []):
        props = feature.get("properties", {})
        geom = feature.get("geometry")
        if not geom:
            continue
        records.append(
            {
                "id": uuid4(),
                "code": str(props.get("code", "")),
                "name": str(props.get("name", "")),
                "state": str(props.get("state", "MG")),
                "geometry": from_shape(shape(dict(geom)), srid=4326),
                "source_name": str(props.get("source_name", "IBGE - Malha Municipal 2023")),
                "source_url": str(
                    props.get("source_url", geojson.get("metadata", {}).get("source_url", ""))
                ),
                "license": str(props.get("license", "Licença Aberta IBGE - Compatível com CC BY 4.0")),
                "observed_at": (
                    datetime.fromisoformat(str(props["observed_at"]))
                    if props.get("observed_at")
                    else None
                ),
                "validation_status": str(props.get("validation_status", "validated")),
                "created_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc),
                "created_by": None,
                "updated_by": None,
            }
        )
    return records


def load_fiscal_modules() -> list[dict[str, Any]]:
    records = json.loads((BASE / "fiscal_modules.json").read_text(encoding="utf-8"))
    out: list[dict[str, Any]] = []
    for record in records:
        out.append(
            {
                "id": uuid4(),
                "municipality": str(record.get("municipality", "")),
                "state": str(record.get("state", "MG")),
                "module_ha": Decimal(str(record.get("module_ha", 0))),
                "source_name": str(record.get("source", "INCRA - Portaria nº 1.113/2023")),
                "source_url": str(record.get("source_url", "")),
                "license": str(record.get("license", "Dados públicos do Governo Federal - Lei de Acesso à Informação")),
                "observed_at": (
                    datetime.fromisoformat(str(record["observed_at"]))
                    if record.get("observed_at")
                    else None
                ),
                "validation_status": str(record.get("validation_status", "validated")),
                "simulated": bool(record.get("simulated", False)),
                "created_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc),
                "created_by": None,
                "updated_by": None,
            }
        )
    return out


def main() -> None:
    database_url = __import__("os").environ.get("DATABASE_URL")
    if not database_url:
        raise SystemExit("DATABASE_URL nao definida")

    engine = create_engine(database_url)
    muni_records = load_municipalities()
    fiscal_records = load_fiscal_modules()

    with Session(engine) as session:
        for record in muni_records:
            session.add(Municipality(**record))
        for record in fiscal_records:
            session.add(FiscalModule(**record))
        session.commit()
        print(f"municipios inseridos: {len(muni_records)}")
        print(f"modulos fiscais inseridos: {len(fiscal_records)}")


if __name__ == "__main__":
    main()
