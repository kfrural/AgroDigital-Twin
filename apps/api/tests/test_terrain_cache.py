from uuid import uuid4

from agrodigital.config import Settings
from agrodigital.models import TerrainSnapshot


def test_terrain_snapshot_has_property_and_expiry():
    snapshot = TerrainSnapshot(property_id=uuid4(), payload={"status": "ok"})

    assert snapshot.property_id is not None
    assert snapshot.payload["status"] == "ok"
    assert TerrainSnapshot.__tablename__ == "terrain_snapshots"


def test_terrain_settings_have_public_defaults():
    settings = Settings()

    assert settings.terrain_elevation_url == "https://api.open-meteo.com/v1/elevation"
    assert settings.terrain_overpass_url == "https://overpass-api.de/api/interpreter"
    assert settings.terrain_http_timeout_seconds == 10
    assert settings.terrain_cache_hours == 24
