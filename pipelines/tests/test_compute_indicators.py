import json
from typing import Any

import httpx
from geo.indicator_payload import build_indicator_payload, persist_to_api

SOURCE_ID = "44444444-4444-4444-8444-444444444444"
OBSERVED_AT = "2026-01-01T00:00:00+00:00"


def record(**overrides: Any) -> dict[str, Any]:
    payload = {
        "property_id": "33333333-3333-4333-8333-333333333333",
        "element_id": "66666666-6666-4666-8666-666666666661",
        "code": "NDVI",
        "value": 0.62,
        "unit": "ratio",
        "method": "NDVI_sentinel2_zonal_mean",
        "source": "simulado",
        "observed_at": "2026-01-01T00:00:00+00:00",
    }
    payload.update(overrides)
    return payload


def test_build_indicator_payload_labels_simulated_source() -> None:
    payload = build_indicator_payload(
        [record()], source_id=SOURCE_ID, observed_at=OBSERVED_AT
    )

    assert set(payload) == {"records"}
    result = payload["records"][0]
    assert result["source_id"] == SOURCE_ID
    assert result["observed_at"] == OBSERVED_AT
    assert result["method"] == "[simulado] NDVI_sentinel2_zonal_mean"
    assert "source" not in result


def test_build_indicator_payload_drops_non_finite_values() -> None:
    payload = build_indicator_payload(
        [
            record(value=float("nan")),
            record(value=float("inf")),
            record(code="NDWI", value=0.18),
        ],
        source_id=SOURCE_ID,
        observed_at=OBSERVED_AT,
    )

    assert len(payload["records"]) == 1
    assert payload["records"][0]["code"] == "NDWI"


def test_persist_to_api_posts_with_token() -> None:
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured["url"] = str(request.url)
        captured["token"] = request.headers.get("X-Service-Token")
        captured["body"] = json.loads(request.content)
        return httpx.Response(200, json={"created": 1, "updated": 0})

    transport = httpx.MockTransport(handler)
    with httpx.Client(transport=transport) as client:
        result = persist_to_api(
            {"records": [record()]},
            api_url="http://api:8000/api/v1",
            token="token",
            client=client,
        )

    assert result == "ok"
    assert captured["url"] == "http://api:8000/api/v1/internal/indicators"
    assert captured["token"] == "token"
    assert len(captured["body"]["records"]) == 1


def test_persist_to_api_raises_on_error_status() -> None:
    transport = httpx.MockTransport(lambda request: httpx.Response(500))
    with httpx.Client(transport=transport) as client:
        try:
            persist_to_api(
                {"records": []},
                api_url="http://api:8000/api/v1",
                token="token",
                client=client,
            )
        except httpx.HTTPStatusError as exc:
            assert exc.response.status_code == 500
        else:
            raise AssertionError("HTTPStatusError was not raised")
