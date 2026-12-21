from __future__ import annotations

import json
import math
from collections.abc import Mapping, Sequence
from typing import Any

import httpx

OUTPUT_FIELDS = (
    "property_id",
    "element_id",
    "code",
    "value",
    "unit",
    "method",
)


def load_indicator_records(path: str) -> list[dict[str, Any]]:
    import pandas as pd

    frame = pd.read_parquet(path)
    return frame.to_dict(orient="records")


def build_indicator_payload(
    records: Sequence[Mapping[str, Any]],
    *,
    source_id: str,
    observed_at: str,
) -> dict[str, list[dict[str, Any]]]:
    prepared: list[dict[str, Any]] = []
    for record in records:
        value = record.get("value")
        if not isinstance(value, (int, float)) or not math.isfinite(value):
            continue
        method = str(record.get("method") or "")
        if record.get("source") == "simulado":
            method = f"[simulado] {method}"
        item = {field: record.get(field) for field in OUTPUT_FIELDS}
        item["value"] = float(value)
        item["method"] = method
        item["source_id"] = source_id
        item["observed_at"] = observed_at
        prepared.append(item)
    return {"records": prepared}


def persist_to_api(
    payload: Mapping[str, Any],
    *,
    api_url: str,
    token: str,
    client: httpx.Client | None = None,
) -> str:
    target = f"{api_url.rstrip('/')}/internal/indicators"

    def send(active: httpx.Client) -> str:
        response = active.post(
            target,
            content=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "X-Service-Token": token,
            },
        )
        response.raise_for_status()
        return "ok"

    if client is not None:
        return send(client)
    with httpx.Client(timeout=30.0) as default_client:
        return send(default_client)
