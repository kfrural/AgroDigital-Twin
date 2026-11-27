import pytest
from geo.validation import is_valid_polygon, same_crs, validate_raster_metadata
from shapely.geometry import LineString, Polygon


def test_same_crs_accepts_equivalent_identifiers() -> None:
    assert same_crs("EPSG:4326", 4326)
    assert same_crs("WGS84", "EPSG:4326")


def test_same_crs_rejects_different_or_missing_crs() -> None:
    assert not same_crs("EPSG:4326", "EPSG:3857")
    assert not same_crs(None, "EPSG:4326")


def test_is_valid_polygon() -> None:
    valid = Polygon([(0, 0), (1, 0), (1, 1), (0, 0)])
    invalid = Polygon([(0, 0), (1, 1), (0, 1), (1, 0)])
    assert is_valid_polygon(valid)
    assert not is_valid_polygon(invalid)
    assert not is_valid_polygon(LineString([(0, 0), (1, 1)]))


def test_validate_raster_metadata() -> None:
    metadata = {
        "crs": "EPSG:4326",
        "width": 512,
        "height": 512,
        "count": 3,
        "transform": "identity",
    }
    result = validate_raster_metadata(metadata, expected_crs=4326)
    assert result["width"] == 512


def test_validate_raster_metadata_rejects_missing_transform() -> None:
    metadata = {"crs": "EPSG:4326", "width": 10, "height": 10, "count": 1}
    with pytest.raises(ValueError, match="transform"):
        validate_raster_metadata(metadata)
