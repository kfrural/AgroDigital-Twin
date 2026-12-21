from datetime import datetime, timezone
from uuid import UUID

import pytest
from shapely.geometry import box

from agrodigital.services.indicators import (
    IndicatorRecordError,
    indicator_natural_key,
    parse_indicator_record,
)

PROPERTY_ID = UUID("33333333-3333-4333-8333-333333333333")
ELEMENT_ID = UUID("66666666-6666-4666-8666-666666666661")
SOURCE_ID = UUID("44444444-4444-4444-8444-444444444444")
PROPERTY = box(0, 0, 0.01, 0.01)
ELEMENTS = {ELEMENT_ID: box(0.001, 0.001, 0.005, 0.005)}
RECORD = {
    "property_id": str(PROPERTY_ID),
    "element_id": str(ELEMENT_ID),
    "source_id": str(SOURCE_ID),
    "code": "NDVI",
    "value": 0.62,
    "unit": "ratio",
    "observed_at": "2026-01-01T00:00:00+00:00",
    "method": "NDVI_sentinel2_zonal_mean",
}


def parse(record: dict) -> object:
    return parse_indicator_record(
        PROPERTY_ID,
        record,
        property_geometry=PROPERTY,
        element_geometries=ELEMENTS,
    )


def test_parse_accepts_valid_record() -> None:
    result = parse(RECORD)

    assert result.code == "NDVI"
    assert result.value == 0.62
    assert result.unit == "ratio"
    assert result.element_id == ELEMENT_ID
    assert result.source_id == SOURCE_ID
    assert result.period_start == datetime(2026, 1, 1, tzinfo=timezone.utc)
    assert result.period_end is None
    assert result.method == "NDVI_sentinel2_zonal_mean"


@pytest.mark.parametrize("value", [float("nan"), float("inf")])
def test_parse_rejects_non_finite_value(value: float) -> None:
    with pytest.raises(IndicatorRecordError, match="finite"):
        parse({**RECORD, "value": value})


def test_parse_rejects_value_outside_index_range() -> None:
    with pytest.raises(IndicatorRecordError, match="within"):
        parse({**RECORD, "value": 1.5})


def test_parse_rejects_unknown_code() -> None:
    with pytest.raises(IndicatorRecordError, match="code"):
        parse({**RECORD, "code": "NDBI"})


def test_parse_rejects_element_outside_property() -> None:
    outside = UUID("66666666-6666-4666-8666-666666666669")
    with pytest.raises(IndicatorRecordError, match="outside"):
        parse_indicator_record(
            PROPERTY_ID,
            {**RECORD, "element_id": str(outside)},
            property_geometry=PROPERTY,
            element_geometries={outside: box(1, 1, 2, 2)},
        )


def test_parse_rejects_unknown_element() -> None:
    unknown = UUID("66666666-6666-4666-8666-666666666668")
    with pytest.raises(IndicatorRecordError, match="element"):
        parse({**RECORD, "element_id": str(unknown)})


def test_parse_rejects_property_mismatch() -> None:
    other = UUID("33333333-3333-4333-8333-333333333339")
    with pytest.raises(IndicatorRecordError, match="property"):
        parse({**RECORD, "property_id": str(other)})


def test_parse_rejects_invalid_source_uuid() -> None:
    with pytest.raises(IndicatorRecordError, match="source_id"):
        parse({**RECORD, "source_id": "nao-e-uuid"})


def test_parse_rejects_missing_observed_at() -> None:
    with pytest.raises(IndicatorRecordError, match="observed_at"):
        parse({key: value for key, value in RECORD.items() if key != "observed_at"})


def test_natural_key_is_stable_for_same_observation() -> None:
    first = indicator_natural_key(PROPERTY_ID, parse(RECORD))
    second = indicator_natural_key(PROPERTY_ID, parse(RECORD))
    changed_method = indicator_natural_key(
        PROPERTY_ID, parse({**RECORD, "method": "outro_metodo"})
    )
    changed_date = indicator_natural_key(
        PROPERTY_ID, parse({**RECORD, "observed_at": "2026-01-02T00:00:00+00:00"})
    )

    assert first == second
    assert first == changed_method
    assert first != changed_date
