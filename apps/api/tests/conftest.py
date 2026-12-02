from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from shapely.geometry import Polygon, box

from agrodigital.main import app


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def square_wgs84() -> Polygon:
    return box(0.0, 0.0, 0.01, 0.01)


@pytest.fixture
def bowtie_wgs84() -> Polygon:
    return Polygon([(0.0, 0.0), (0.01, 0.01), (0.0, 0.01), (0.01, 0.0)])
