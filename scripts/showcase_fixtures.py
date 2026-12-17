from __future__ import annotations

PROPERTY_ID = "11111111-1111-4111-8111-111111111111"
CREATED_AT = "2026-12-01T10:00:00Z"


def property_payload() -> dict:
    return {
        "id": PROPERTY_ID,
        "owner_id": "22222222-2222-4222-8222-222222222222",
        "name": "Fazenda Simulada do Cerrado",
        "geometry": {
            "type": "Polygon",
            "coordinates": [[
                [-43.9420, -19.9320],
                [-43.9250, -19.9335],
                [-43.9180, -19.9280],
                [-43.9195, -19.9150],
                [-43.9280, -19.9120],
                [-43.9380, -19.9180],
                [-43.9410, -19.9250],
                [-43.9420, -19.9320],
            ]],
        },
        "area_ha": 86.4,
        "perimeter_m": 3820,
        "municipality": "Viçosa",
        "state": "MG",
        "fiscal_module_ha": 22.0,
        "size_class": "média",
        "activities": ["lavoura", "pecuária"],
        "geometry_source": "simulado",
        "validation_status": "validated",
        "created_at": CREATED_AT,
        "inferences": [],
    }


def _irregular_polygon(center_lon: float, center_lat: float, radius: float, n_points: int, jitter: float) -> dict:
    import math
    import random
    random.seed(42)
    coords = []
    for i in range(n_points):
        angle = 2 * math.pi * i / n_points
        r = radius * (1 + random.uniform(-jitter, jitter))
        coords.append([center_lon + r * math.cos(angle), center_lat + r * math.sin(angle)])
    coords.append(coords[0])
    return {"type": "Polygon", "coordinates": [coords]}


def _river_linestring(points: list[list[float]]) -> dict:
    return {"type": "LineString", "coordinates": points}


def element_payloads() -> list[dict]:
    definitions = [
        ("33333333-3333-4333-8333-333333333331", "casa", "Casa sede simulada", {"type": "Point", "coordinates": [-43.9360, -19.9260]}, 0.94),
        ("33333333-3333-4333-8333-333333333332", "lago", "Lago simulado", _irregular_polygon(-43.9280, -19.9180, 0.0018, 8, 0.3), 0.88),
        ("33333333-3333-4333-8333-333333333333", "lavoura", "Talhão 1 — Soja", _irregular_polygon(-43.9350, -19.9160, 0.0022, 10, 0.25), 0.91),
        ("33333333-3333-4333-8333-333333333334", "lavoura", "Talhão 2 — Milho", _irregular_polygon(-43.9240, -19.9220, 0.0019, 9, 0.3), 0.89),
        ("33333333-3333-4333-8333-333333333335", "lavoura", "Talhão 3 — Pastagem", _irregular_polygon(-43.9300, -19.9280, 0.0020, 8, 0.2), 0.86),
        ("33333333-3333-4333-8333-333333333336", "curral", "Curral principal", _irregular_polygon(-43.9250, -19.9290, 0.0008, 6, 0.15), 0.83),
        ("33333333-3333-4333-8333-333333333337", "rio", "Rio Simulado", _river_linestring([
            [-43.9400, -19.9300],
            [-43.9350, -19.9250],
            [-43.9280, -19.9200],
            [-43.9220, -19.9150],
            [-43.9180, -19.9120],
        ]), 0.75),
        ("33333333-3333-4333-8333-333333333338", "cerca", "Cerca divisória", _river_linestring([
            [-43.9320, -19.9280],
            [-43.9280, -19.9240],
            [-43.9240, -19.9210],
        ]), 0.90),
    ]
    return [
        {
            "id": element_id,
            "property_id": PROPERTY_ID,
            "source_id": "44444444-4444-4444-8444-444444444444",
            "category": category,
            "name": name,
            "geometry": geometry,
            "attributes": {"source": "simulado", "simulated": True},
            "confidence": confidence,
            "detection_method": "simulado",
            "observed_at": CREATED_AT,
            "validation_status": "reviewed",
            "created_at": CREATED_AT,
        }
        for element_id, category, name, geometry, confidence in definitions
    ]


def terrain_payload() -> dict:
    return {
        "property_id": PROPERTY_ID,
        "status": "ok",
        "stale": False,
        "generated_at": CREATED_AT,
        "sources": [
            {
                "name": "Insumo simulado de vegetação",
                "url": "https://example.invalid/simulado/vegetacao",
                "license": "simulado",
                "fetched_at": CREATED_AT,
                "method": "gerado para demonstração",
            }
        ],
        "topography": {
            "samples": [
                {"longitude": -43.9400, "latitude": -19.9320, "elevation_m": 640},
                {"longitude": -43.9200, "latitude": -19.9300, "elevation_m": 655},
                {"longitude": -43.9300, "latitude": -19.9150, "elevation_m": 648},
                {"longitude": -43.9180, "latitude": -19.9120, "elevation_m": 662},
            ],
            "min_elevation_m": 640,
            "max_elevation_m": 662,
            "mean_elevation_m": 651.25,
            "relief_m": 22,
            "method": "simulado",
            "validation_status": "reviewed",
        },
        "vegetation": {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "id": "vegetacao-simulada-1",
                    "properties": {"class": "vegetação nativa simulada", "source": "simulado"},
                    "geometry": _irregular_polygon(-43.9380, -19.9270, 0.0025, 12, 0.3),
                },
                {
                    "type": "Feature",
                    "id": "vegetacao-simulada-2",
                    "properties": {"class": "vegetação ripária simulada", "source": "simulado"},
                    "geometry": _irregular_polygon(-43.9250, -19.9170, 0.0015, 10, 0.25),
                },
            ],
        },
        "water": {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "id": "agua-simulada-1",
                    "properties": {"class": "corpo d'água simulado", "source": "simulado"},
                    "geometry": _irregular_polygon(-43.9280, -19.9180, 0.0018, 8, 0.3),
                },
                {
                    "type": "Feature",
                    "id": "rio-simulado-1",
                    "properties": {"class": "curso d'água simulado", "source": "simulado"},
                    "geometry": _river_linestring([
                        [-43.9400, -19.9300],
                        [-43.9350, -19.9250],
                        [-43.9280, -19.9200],
                        [-43.9220, -19.9150],
                        [-43.9180, -19.9120],
                    ]),
                },
            ],
        },
        "limitations": ["Camadas geradas para demonstração; não representam levantamento real."],
    }


def indicator_payloads() -> list[dict]:
    return [
        {
            "id": "55555555-5555-4555-8555-555555555551",
            "property_id": PROPERTY_ID,
            "element_id": None,
            "source_id": "44444444-4444-4444-8444-444444444444",
            "code": "NDVI",
            "value": 0.62,
            "unit": "índice",
            "period_start": "2026-11-01T00:00:00Z",
            "period_end": "2026-11-30T23:59:59Z",
            "method": "cálculo simulado para demonstração",
            "computed_at": CREATED_AT,
            "validation_status": "reviewed",
            "created_at": CREATED_AT,
        },
        {
            "id": "55555555-5555-4555-8555-555555555552",
            "property_id": PROPERTY_ID,
            "element_id": None,
            "source_id": "44444444-4444-4444-8444-444444444444",
            "code": "NDWI",
            "value": 0.18,
            "unit": "índice",
            "period_start": "2026-11-01T00:00:00Z",
            "period_end": "2026-11-30T23:59:59Z",
            "method": "cálculo simulado para demonstração",
            "computed_at": CREATED_AT,
            "validation_status": "reviewed",
            "created_at": CREATED_AT,
        },
    ]


def alert_payloads() -> list[dict]:
    return [
        {
            "id": "66666666-6666-4666-8666-666666666661",
            "property_id": PROPERTY_ID,
            "element_id": None,
            "kind": "sinal simulado de umidade",
            "severity": "warning",
            "title": "Umidade observada simulada",
            "description": "Sinal simulado de maior umidade na porção norte da propriedade.",
            "evidence": {"source": "simulado", "indicator": "NDWI"},
            "confidence": 0.78,
            "observed_at": CREATED_AT,
            "status": "open",
            "recommended_action": "Conferir em campo antes de qualquer decisão.",
            "validation_status": "pending",
            "created_at": CREATED_AT,
        },
        {
            "id": "66666666-6666-4666-8666-666666666662",
            "property_id": PROPERTY_ID,
            "element_id": None,
            "kind": "sinal simulado de vegetação",
            "severity": "info",
            "title": "Vegetação observada simulada",
            "description": "Variação simulada de vegetação entre as amostras do período.",
            "evidence": {"source": "simulado", "indicator": "NDVI"},
            "confidence": 0.71,
            "observed_at": CREATED_AT,
            "status": "open",
            "recommended_action": "Comparar com histórico e observação de campo.",
            "validation_status": "pending",
            "created_at": CREATED_AT,
        },
    ]