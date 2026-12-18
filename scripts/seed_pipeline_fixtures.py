from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime
from decimal import Decimal
from pathlib import Path
from uuid import UUID

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "apps" / "api" / "src"))

from agrodigital.config import get_settings
from agrodigital.models import Base, DataSource, Property, TerritoryElement, User
from agrodigital.services.geometry import area_hectares, perimeter_meters
from shapely.geometry import shape
from shapely.wkt import dumps as wkt_dumps
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

USER_ID = UUID("77777777-7777-4777-8777-777777777777")


def _read_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def _database_url() -> str:
    url = get_settings().database_url
    if "@db:" in url:
        return url.replace("@db:", "@localhost:")
    if "@db/" in url:
        return url.replace("@db/", "@localhost/")
    return url


def seed(inputs: Path) -> None:
    property_feature = _read_json(inputs / "property.geojson")
    plots = _read_json(inputs / "plots.geojson")
    property_properties = property_feature["properties"]
    property_id = UUID(property_properties["property_id"])
    source_id = UUID(property_properties["source_id"])
    observed_at = datetime.fromisoformat(property_properties["observed_at"])

    engine = create_engine(_database_url(), pool_pre_ping=True)
    Base.metadata.create_all(engine)

    with Session(engine) as session:
        session.merge(
            User(
                id=USER_ID,
                name="Simulado — pipeline Airflow",
                email="pipeline-simulado@exemplo.invalid",
                password_hash="simulado",
                is_active=True,
                created_by=USER_ID,
            )
        )
        session.merge(
            DataSource(
                id=source_id,
                name="Simulado — pipeline Airflow",
                source_type="simulado",
                license="simulado",
                metadata_={"observed_at": observed_at.date().isoformat(), "label": "simulado"},
                validation_status="pending",
                created_by=USER_ID,
            )
        )
        property_geometry = shape(property_feature["geometry"])
        session.merge(
            Property(
                id=property_id,
                owner_id=USER_ID,
                name="Propriedade simulada (pipeline)",
                geometry=wkt_dumps(property_geometry),
                area_ha=Decimal(str(area_hectares(property_geometry))),
                perimeter_m=Decimal(str(perimeter_meters(property_geometry))),
                geometry_source="simulated",
                validation_status="pending",
                created_by=USER_ID,
            )
        )
        for index, feature in enumerate(plots["features"], start=1):
            properties = feature["properties"]
            geometry = shape(feature["geometry"])
            session.merge(
                TerritoryElement(
                    id=UUID(properties["element_id"]),
                    property_id=UUID(properties["property_id"]),
                    source_id=UUID(properties["source_id"]),
                    category="plot",
                    name=f"Talhão simulado {index:02d}",
                    geometry=wkt_dumps(geometry),
                    attributes={"source": properties["source"]},
                    observed_at=datetime.fromisoformat(properties["observed_at"]),
                    validation_status="pending",
                    created_by=USER_ID,
                )
            )
        session.commit()
    print(f"Seed do cenário simulado concluído: {inputs}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Semeador do cenário simulado da pipeline")
    parser.add_argument("--inputs", required=True, type=Path)
    args = parser.parse_args()
    seed(args.inputs)


if __name__ == "__main__":
    main()
