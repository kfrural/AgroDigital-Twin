from decimal import Decimal

import pytest
from geoalchemy2.shape import from_shape
from shapely.geometry import box
from sqlalchemy import text

from agrodigital.models import Property, User
from agrodigital.services.geometry import area_hectares, perimeter_meters

pytestmark = pytest.mark.integration


def test_postgis_version_is_at_least_three(db_session):
    version = db_session.scalar(text("select postgis_version()"))
    assert int(version.split(".")[0]) >= 3


def test_integration_session_uses_temporary_schema(db_session):
    assert db_session.scalar(text("select current_schema()")).startswith("test_")


def test_property_geometry_is_srid_4326_and_area_positive(db_session):
    owner = User(
        name="Produtor simulado",
        email="integracao-postgis@simulado.local",
        password_hash="simulado",
    )
    geometry = from_shape(box(-43.9, -19.9, -43.8, -19.8), srid=4326)
    property_ = Property(
        owner=owner,
        name="Propriedade simulada",
        geometry=geometry,
        area_ha=Decimal(str(area_hectares(box(-43.9, -19.9, -43.8, -19.8)))),
        perimeter_m=Decimal(str(perimeter_meters(box(-43.9, -19.9, -43.8, -19.8)))),
    )
    db_session.add(property_)
    db_session.commit()
    srid, area = db_session.execute(
        text(
            "select ST_SRID(geometry), ST_Area(geometry::geography) "
            "from properties where id = :id"
        ),
        {"id": property_.id},
    ).one()
    assert srid == 4326
    assert area > 0
    assert property_.area_ha == pytest.approx(
        Decimal(str(area)) / Decimal("10000"),
        rel=Decimal("0.01"),
    )
