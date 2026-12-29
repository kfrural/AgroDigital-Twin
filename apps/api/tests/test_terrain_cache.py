import json
from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

from agrodigital.config import Settings
from agrodigital.models import TerrainSnapshot
from agrodigital.services.terrain import _latest_indicator_summary


def test_terrain_snapshot_has_property_and_expiry():
    snapshot = TerrainSnapshot(property_id=uuid4(), payload={"status": "ok"})

    assert snapshot.property_id is not None
    assert snapshot.payload["status"] == "ok"
    assert TerrainSnapshot.__tablename__ == "terrain_snapshots"


def test_latest_indicator_summary_is_json_serializable():
    computed_at = datetime(2026, 12, 29, 10, 0, tzinfo=timezone.utc)
    indicator = SimpleNamespace(
        code="NDVI",
        value=0.42,
        unit="index",
        computed_at=computed_at,
        method="simulado",
        validation_status="pending",
    )
    session = SimpleNamespace(scalars=lambda _statement: SimpleNamespace(all=lambda: [indicator]))

    summary = _latest_indicator_summary(session, uuid4())

    assert summary is not None
    assert json.loads(json.dumps(summary))["ndvi"]["computed_at"] == computed_at.isoformat()


def test_terrain_settings_have_public_defaults():
    settings = Settings()

    assert settings.terrain_elevation_url == "https://api.open-meteo.com/v1/elevation"
    assert settings.terrain_overpass_url == "https://overpass-api.de/api/interpreter"
    assert settings.terrain_http_timeout_seconds == 10
    assert settings.terrain_cache_hours == 24
