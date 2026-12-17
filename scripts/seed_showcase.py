from __future__ import annotations

import os
import sys
from pathlib import Path
from uuid import UUID

# Add the API source to path
sys.path.insert(0, str(Path(__file__).parent.parent / "apps" / "api" / "src"))

from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from shapely.geometry import shape
from shapely.wkt import dumps as wkt_dumps

from agrodigital.config import get_settings
from agrodigital.models import (
    Property,
    TerritoryElement,
    TerrainSnapshot,
    Indicator,
    Alert,
    Base,
    User,
    DataSource,
)
from showcase_fixtures import (
    PROPERTY_ID,
    property_payload,
    element_payloads,
    terrain_payload,
    indicator_payloads,
    alert_payloads,
)


def main() -> None:
    settings = get_settings()
    # Use the database URL from settings, but replace 'db' with 'localhost' for host access
    db_url = settings.database_url
    if "@db:" in db_url:
        db_url = db_url.replace("@db:", "@localhost:")
    elif "@db/" in db_url:
        db_url = db_url.replace("@db/", "@localhost/")
    engine = create_engine(db_url, pool_pre_ping=True)
    
    # Ensure tables exist
    Base.metadata.create_all(engine)
    
    with Session(engine) as session:
        # Seed user (owner)
        owner_id = UUID("22222222-2222-4222-8222-222222222222")
        user = User(
            id=owner_id,
            name="Simulated Owner",
            email="simulado@exemplo.com",
            password_hash="simulado",
            is_active=True,
        )
        session.merge(user)
        print("Seeded simulated user")
        
        # Seed data source
        source_id = UUID("44444444-4444-4444-8444-444444444444")
        source = DataSource(
            id=source_id,
            name="Simulated Data Source",
            source_type="simulated",
            license="simulated",
        )
        session.merge(source)
        print("Seeded simulated data source")
        
        # Seed property
        prop_data = property_payload()
        prop = Property(
            id=UUID(prop_data["id"]),
            owner_id=UUID(prop_data["owner_id"]),
            name=prop_data["name"],
            geometry=wkt_dumps(shape(prop_data["geometry"])),
            area_ha=prop_data["area_ha"],
            perimeter_m=prop_data["perimeter_m"],
            municipality=prop_data["municipality"],
            state=prop_data["state"],
            fiscal_module_ha=prop_data["fiscal_module_ha"],
            size_class=prop_data["size_class"],
            activities=prop_data["activities"],
            geometry_source=prop_data["geometry_source"],
            validation_status=prop_data["validation_status"],
        )
        session.merge(prop)
        print(f"Seeded property: {prop.name}")
        
        # Seed elements
        for el_data in element_payloads():
            el = TerritoryElement(
                id=UUID(el_data["id"]),
                property_id=UUID(el_data["property_id"]),
                source_id=UUID(el_data["source_id"]) if el_data["source_id"] else None,
                category=el_data["category"],
                name=el_data["name"],
                geometry=wkt_dumps(shape(el_data["geometry"])),
                attributes=el_data["attributes"],
                confidence=el_data["confidence"],
                detection_method=el_data["detection_method"],
                observed_at=el_data["observed_at"],
                validation_status=el_data["validation_status"],
            )
            session.merge(el)
        print(f"Seeded {len(element_payloads())} elements")
        
        from datetime import datetime, timedelta, timezone
        # Seed terrain
        terrain_data = terrain_payload()
        terrain = TerrainSnapshot(
            property_id=UUID(terrain_data["property_id"]),
            payload=terrain_data,
            expires_at=datetime.now(timezone.utc) + timedelta(days=30),
        )
        session.merge(terrain)
        print("Seeded terrain")
        
        # Seed indicators
        for ind_data in indicator_payloads():
            ind = Indicator(
                id=UUID(ind_data["id"]),
                property_id=UUID(ind_data["property_id"]),
                element_id=UUID(ind_data["element_id"]) if ind_data["element_id"] else None,
                source_id=UUID(ind_data["source_id"]) if ind_data["source_id"] else None,
                code=ind_data["code"],
                value=ind_data["value"],
                unit=ind_data["unit"],
                period_start=ind_data["period_start"],
                period_end=ind_data["period_end"],
                method=ind_data["method"],
                computed_at=ind_data["computed_at"],
                validation_status=ind_data["validation_status"],
            )
            session.merge(ind)
        print(f"Seeded {len(indicator_payloads())} indicators")
        
        # Seed alerts
        for alert_data in alert_payloads():
            alert = Alert(
                id=UUID(alert_data["id"]),
                property_id=UUID(alert_data["property_id"]),
                element_id=UUID(alert_data["element_id"]) if alert_data["element_id"] else None,
                kind=alert_data["kind"],
                severity=alert_data["severity"],
                title=alert_data["title"],
                description=alert_data["description"],
                evidence=alert_data["evidence"],
                confidence=alert_data["confidence"],
                observed_at=alert_data["observed_at"],
                status=alert_data["status"],
                recommended_action=alert_data["recommended_action"],
                validation_status=alert_data["validation_status"],
            )
            session.merge(alert)
        print(f"Seeded {len(alert_payloads())} alerts")
        
        session.commit()
        print("Showcase data seeded successfully!")


if __name__ == "__main__":
    main()