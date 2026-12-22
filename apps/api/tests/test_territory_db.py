"""Testes para as funcoes de territorio que consultam o banco via PostGIS.

Usam mock da sessao SQLAlchemy para nao depender de banco real.
"""
from __future__ import annotations

from decimal import Decimal
from unittest.mock import MagicMock

import pytest
from sqlalchemy.orm import Session

from agrodigital.models import FiscalModule, Municipality
from agrodigital.services.territory import (
    identify_municipality_by_geometry_db,
    resolve_fiscal_module_db,
)


@pytest.fixture
def session() -> Session:
    return MagicMock(spec=Session)


def _mock_scalar(result_object):
    mock = MagicMock(spec=Session)
    mock.scalar.return_value = result_object
    return mock


def _mock_execute(result_row):
    mock = MagicMock(spec=Session)
    mock_result = MagicMock()
    mock_result.first.return_value = result_row
    mock.execute.return_value = mock_result
    return mock


def test_identify_municipality_by_geometry_db_contains(session):
    muni = Municipality(
        id="11111111-1111-1111-1111-111111111111",
        code="3100104",
        name="Abadia dos Dourados",
        state="MG",
        geometry=None,
        source_name="IBGE",
        source_url=None,
        license="CC BY 4.0",
        observed_at=None,
        validation_status="validated",
    )
    session.scalar.return_value = muni

    wkt = "SRID=4326;POINT(-47.45 -18.47)"
    result = identify_municipality_by_geometry_db(session, wkt)

    assert result is not None
    assert result["name"] == "Abadia dos Dourados"
    assert result["state"] == "MG"
    assert result["method"] == "contains"
    assert result["confidence"] == 1.0


def test_identify_municipality_by_geometry_db_largest_intersection(session):
    muni = Municipality(
        id="22222222-2222-2222-2222-222222222222",
        code="3100203",
        name="Abaete",
        state="MG",
        geometry=None,
        source_name="IBGE",
        source_url=None,
        license="CC BY 4.0",
        observed_at=None,
        validation_status="validated",
    )
    # Primeiro select (contains) retorna None, segundo (intersects) retorna o municipio
    session.scalar.return_value = None
    session.execute.return_value.first.return_value = (muni, Decimal("0.5"))

    wkt = "SRID=4326;POINT(-47.45 -18.47)"
    result = identify_municipality_by_geometry_db(session, wkt)

    assert result is not None
    assert result["name"] == "Abaete"
    assert result["method"] == "largest_intersection"
    # Confidence pode ser None quando target_area e uma expressao SQL nao numerica
    assert result["confidence"] is None or isinstance(result["confidence"], float)


def test_identify_municipality_by_geometry_db_none(session):
    session.scalar.return_value = None
    session.execute.return_value.first.return_value = None

    wkt = "SRID=4326;POINT(-47.45 -18.47)"
    result = identify_municipality_by_geometry_db(session, wkt)

    assert result is None


def test_resolve_fiscal_module_db_returns_record(session):
    record = FiscalModule(
        id="33333333-3333-3333-3333-333333333333",
        municipality="Abadia dos Dourados",
        state="MG",
        module_ha=Decimal("18.0"),
        source_name="INCRA",
        source_url=None,
        license="LAI",
        observed_at=None,
        validation_status="validated",
        simulated=False,
    )
    session.scalar.return_value = record

    result = resolve_fiscal_module_db(session, "Abadia dos Dourados", "MG")

    assert result is not None
    assert result["municipality"] == "Abadia dos Dourados"
    assert result["state"] == "MG"
    assert result["module_ha"] == 18.0
    assert result["simulated"] is False


def test_resolve_fiscal_module_db_none(session):
    session.scalar.return_value = None

    result = resolve_fiscal_module_db(session, "Municipio Inexistente", "MG")

    assert result is None
