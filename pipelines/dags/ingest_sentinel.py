from __future__ import annotations

import json
import os
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

from airflow import DAG
from airflow.operators.python import PythonOperator
from geo.clipping import clip_raster_by_geometry
from geo.validation import is_valid_polygon, validate_raster_metadata
from shapely.geometry import shape

DEFAULT_PROPERTY_PATH = "/opt/airflow/data/property.geojson"
DEFAULT_CATALOG_PATH = "/opt/airflow/data/sentinel/catalog.json"
DEFAULT_RASTER_PATH = "/opt/airflow/data/sentinel/B04.tif"
DEFAULT_CLIPPED_PATH = "/opt/airflow/data/sentinel/property_B04.tif"


def load_property_geometry(path: str) -> dict[str, Any]:
    payload = json.loads(Path(path).read_text(encoding="utf-8"))
    geometry = payload.get("geometry", payload)
    if not is_valid_polygon(geometry):
        raise ValueError("Property geometry must be a valid EPSG:4326 polygon")
    return geometry


def ingest_sentinel(**context: Any) -> str:
    catalog_path = os.environ.get("SENTINEL_STAC_PATH", DEFAULT_CATALOG_PATH)
    payload = json.loads(Path(catalog_path).read_text(encoding="utf-8"))
    context["ti"].xcom_push(key="sentinel_catalog", value=payload)
    return catalog_path


def clip_sentinel_by_property(**context: Any) -> str:
    catalog = context["ti"].xcom_pull(
        key="sentinel_catalog",
        task_ids="ingest_sentinel_scene",
    ) or {}
    raster_path = str(
        catalog.get(
            "raster",
            os.environ.get("RASTER_RED_PATH", DEFAULT_RASTER_PATH),
        )
    )
    property_path = os.environ.get("PROPERTY_GEOJSON_PATH", DEFAULT_PROPERTY_PATH)
    output_path = os.environ.get("CLIPPED_RASTER_PATH", DEFAULT_CLIPPED_PATH)
    geometry = shape(load_property_geometry(property_path))
    return clip_raster_by_geometry(raster_path, geometry, output_path)


def validate_clipped_scene(**context: Any) -> str:
    import rasterio

    output_path = str(context["ti"].xcom_pull(task_ids="clip_by_property"))
    with rasterio.open(output_path) as source:
        validate_raster_metadata(source.meta)
    return output_path


default_args = {
    "owner": "agrodigital",
    "start_date": datetime(2026, 1, 1),
    "retries": 3,
    "retry_delay": timedelta(minutes=30),
    "execution_timeout": timedelta(hours=2),
}

with DAG(
    dag_id="ingest_sentinel",
    description="Ingestão e recorte de cenas Sentinel-2 por propriedade",
    schedule=timedelta(days=5),
    catchup=False,
    default_args=default_args,
    dagrun_timeout=timedelta(days=2),
    tags=["ingest", "sentinel", "geospatial"],
) as dag:
    ingest_task = PythonOperator(
        task_id="ingest_sentinel_scene",
        python_callable=ingest_sentinel,
    )
    clip_task = PythonOperator(
        task_id="clip_by_property",
        python_callable=clip_sentinel_by_property,
    )
    validate_task = PythonOperator(
        task_id="validate_clipped_scene",
        python_callable=validate_clipped_scene,
    )
    ingest_task >> clip_task >> validate_task
