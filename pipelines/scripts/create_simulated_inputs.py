from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path
from typing import Any

import numpy as np
import rasterio
from rasterio.transform import from_origin

DEFAULT_OUTPUT = "/opt/airflow/data"
SOURCE = "simulado"
OBSERVED_AT = "2026-01-01"
PROPERTY_ID = "33333333-3333-4333-8333-333333333333"
SOURCE_ID = "44444444-4444-4444-8444-444444444444"
ELEMENT_IDS = (
    "66666666-6666-4666-8666-666666666661",
    "66666666-6666-4666-8666-666666666662",
)
TRANSFORM = from_origin(-44.0, -19.9, 0.005, 0.005)


def _polygon(coordinates: list[list[float]]) -> dict[str, Any]:
    return {"type": "Polygon", "coordinates": [coordinates]}


def _feature(properties: dict[str, Any], geometry: dict[str, Any]) -> dict[str, Any]:
    return {"type": "Feature", "properties": properties, "geometry": geometry}


def _write_json(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def _write_raster(path: Path, values: np.ndarray, source: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with rasterio.open(
        path,
        "w",
        driver="GTiff",
        height=values.shape[0],
        width=values.shape[1],
        count=1,
        dtype="float32",
        crs="EPSG:4326",
        transform=TRANSFORM,
        nodata=-9999.0,
    ) as target:
        target.write(values.astype("float32"), 1)
        target.update_tags(source=source, observed_at=OBSERVED_AT, label="simulado")


def _write_climate(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    header = [
        "data",
        "precipitacao",
        "temp_max",
        "temp_min",
        "umidade",
        "radiacao",
        "vento",
    ]
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle, delimiter=";")
        writer.writerow(header)
        for day in range(1, 11):
            writer.writerow(
                [
                    f"2026-01-{day:02d}",
                    f"{day * 0.5:.1f}",
                    f"{28 + day % 3}.0",
                    f"{18 + day % 2}.0",
                    f"{70 + day}.0",
                    f"{12000 + day * 100}.0",
                    f"{1.5 + day / 10:.1f}",
                ]
            )


def create_simulated_inputs(output: Path) -> dict[str, Path]:
    root = output.resolve()
    sentinel = root / "sentinel"
    climate = root / "climate"

    property_geometry = _polygon(
        [
            [-43.995, -19.995],
            [-43.905, -19.995],
            [-43.905, -19.905],
            [-43.995, -19.905],
            [-43.995, -19.995],
        ]
    )
    _write_json(
        root / "property.geojson",
        _feature(
            {
                "property_id": PROPERTY_ID,
                "source": SOURCE,
                "source_id": SOURCE_ID,
                "observed_at": OBSERVED_AT,
                "label": "simulado",
            },
            property_geometry,
        ),
    )

    plots_geometry = {
        "type": "FeatureCollection",
        "features": [
            _feature(
                {
                    "property_id": PROPERTY_ID,
                    "element_id": ELEMENT_IDS[0],
                    "source": SOURCE,
                    "source_id": SOURCE_ID,
                    "observed_at": OBSERVED_AT,
                    "label": "simulado",
                },
                _polygon(
                    [
                        [-43.990, -19.990],
                        [-43.955, -19.990],
                        [-43.955, -19.955],
                        [-43.990, -19.955],
                        [-43.990, -19.990],
                    ]
                ),
            ),
            _feature(
                {
                    "property_id": PROPERTY_ID,
                    "element_id": ELEMENT_IDS[1],
                    "source": SOURCE,
                    "source_id": SOURCE_ID,
                    "observed_at": OBSERVED_AT,
                    "label": "simulado",
                },
                _polygon(
                    [
                        [-43.945, -19.945],
                        [-43.910, -19.945],
                        [-43.910, -19.910],
                        [-43.945, -19.910],
                        [-43.945, -19.945],
                    ]
                ),
            ),
        ],
    }
    _write_json(root / "plots.geojson", plots_geometry)

    rows, columns = np.mgrid[0:20, 0:20]
    red = 0.08 + rows * 0.004
    nir = 0.35 + columns * 0.008
    green = 0.12 + rows * 0.002 + columns * 0.001
    cloud = np.zeros((20, 20), dtype=np.float32)

    raster_paths = {
        "B04.tif": sentinel / "B04.tif",
        "property_B04.tif": sentinel / "property_B04.tif",
        "property_B08.tif": sentinel / "property_B08.tif",
        "property_B03.tif": sentinel / "property_B03.tif",
        "cloud_mask.tif": sentinel / "cloud_mask.tif",
    }
    for name, values in (
        ("B04.tif", red),
        ("property_B04.tif", red),
        ("property_B08.tif", nir),
        ("property_B03.tif", green),
        ("cloud_mask.tif", cloud),
    ):
        _write_raster(raster_paths[name], values, SOURCE)

    catalog = {
        "source": SOURCE,
        "label": "simulado",
        "observed_at": OBSERVED_AT,
        "raster": str(raster_paths["B04.tif"]),
        "bands": {
            "red": str(raster_paths["property_B04.tif"]),
            "nir": str(raster_paths["property_B08.tif"]),
            "green": str(raster_paths["property_B03.tif"]),
            "cloud": str(raster_paths["cloud_mask.tif"]),
        },
    }
    _write_json(sentinel / "catalog.json", catalog)

    _write_climate(climate / "inmet.csv")

    return {
        "catalog": sentinel / "catalog.json",
        "property": root / "property.geojson",
        "plots": root / "plots.geojson",
        "climate": climate / "inmet.csv",
        **raster_paths,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Gerar insumos simulados para as DAGs")
    parser.add_argument("--output", default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    paths = create_simulated_inputs(Path(args.output))
    for name in sorted(paths):
        print(f"{name}: {paths[name]}")


if __name__ == "__main__":
    main()
