from __future__ import annotations

import os
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from airflow import DAG
from airflow.operators.python import PythonOperator
from geo.indicator_payload import (
    build_indicator_payload,
    load_indicator_records,
    persist_to_api,
)
from geo.indices import ndvi, ndwi
from geo.validation import validate_raster_metadata
from numpy.typing import NDArray
from rasterio.features import geometry_mask
from shapely.geometry import mapping

DEFAULT_RED_PATH = "/opt/airflow/data/sentinel/property_B04.tif"
DEFAULT_NIR_PATH = "/opt/airflow/data/sentinel/property_B08.tif"
DEFAULT_GREEN_PATH = "/opt/airflow/data/sentinel/property_B03.tif"
DEFAULT_CLOUD_PATH = "/opt/airflow/data/sentinel/cloud_mask.tif"
DEFAULT_PLOTS_PATH = "/opt/airflow/data/plots.geojson"
DEFAULT_OUTPUT_PATH = "/opt/airflow/data/indicators.parquet"

FloatArray = NDArray[np.float64]


def _observation_timestamp(context: Any) -> str:
    override = os.environ.get("INDICATOR_OBSERVED_AT")
    if override:
        return override
    observed_date = str(context.get("ds", datetime.now(UTC).date().isoformat()))
    return f"{observed_date[:10]}T00:00:00+00:00"


def read_band(
    path: str,
    *,
    expected_crs: object | None = None,
) -> tuple[FloatArray, Any, object, dict[str, Any]]:
    import rasterio

    with rasterio.open(path) as source:
        validate_raster_metadata(source.meta, expected_crs=expected_crs)
        array = np.asarray(source.read(1), dtype=np.float64)
        return array, source.transform, source.crs, source.meta.copy()


def build_cloud_mask(raster_path: str, cloud_path: str | None) -> NDArray[np.bool_]:
    import rasterio

    with rasterio.open(raster_path) as source:
        band = source.read(1, masked=True)
        cloud = np.ma.getmaskarray(band)
        if source.nodata is not None:
            cloud |= np.asarray(band.data) == source.nodata
    if cloud_path is None or not Path(cloud_path).exists():
        return np.asarray(cloud, dtype=np.bool_)
    with rasterio.open(cloud_path) as source:
        cloud_band = source.read(1)
    if cloud_band.shape != cloud.shape:
        raise ValueError("Cloud mask must have the same shape as the bands")
    return np.asarray(cloud | (cloud_band > 0), dtype=np.bool_)


def load_plots(path: str) -> Any:
    import geopandas as gpd

    plots = gpd.read_file(path)
    if plots.crs is None:
        plots = plots.set_crs("EPSG:4326")
    return plots.to_crs("EPSG:4326")


def mean_for_plot(values: FloatArray, plot_mask: NDArray[np.bool_]) -> float:
    selected = values[plot_mask]
    selected = selected[np.isfinite(selected)]
    if selected.size == 0:
        return float("nan")
    return float(np.mean(selected))


def compute_plot_indices(**context: Any) -> str:
    red_path = os.environ.get("RASTER_RED_PATH", DEFAULT_RED_PATH)
    nir_path = os.environ.get("RASTER_NIR_PATH", DEFAULT_NIR_PATH)
    green_path = os.environ.get("RASTER_GREEN_PATH", DEFAULT_GREEN_PATH)
    cloud_path = os.environ.get("RASTER_CLOUD_PATH", DEFAULT_CLOUD_PATH)
    plots_path = os.environ.get("PLOTS_PATH", DEFAULT_PLOTS_PATH)

    red, transform, crs, _ = read_band(red_path)
    nir, nir_transform, _, _ = read_band(nir_path, expected_crs=crs)
    green, green_transform, _, _ = read_band(green_path, expected_crs=crs)
    if red.shape != nir.shape or red.shape != green.shape:
        raise ValueError("Sentinel bands must have the same shape")
    if transform != nir_transform or transform != green_transform:
        raise ValueError("Sentinel bands must have the same transform")

    cloud_mask = build_cloud_mask(red_path, cloud_path)
    ndvi_values = ndvi(red, nir, cloud_mask=cloud_mask)
    ndwi_values = ndwi(green, nir, cloud_mask=cloud_mask)
    plots = load_plots(plots_path)
    observed_at = _observation_timestamp(context)
    records: list[dict[str, Any]] = []
    for _, row in plots.iterrows():
        plot_mask = np.asarray(
            geometry_mask(
                [mapping(row.geometry)],
                out_shape=red.shape,
                transform=transform,
                invert=True,
                all_touched=True,
            ),
            dtype=np.bool_,
        )
        for code, values in (("NDVI", ndvi_values), ("NDWI", ndwi_values)):
            records.append(
                {
                    "property_id": str(row.get("property_id", "")),
                    "element_id": str(row.get("element_id", row.get("id", ""))),
                    "code": code,
                    "value": mean_for_plot(values, plot_mask),
                    "unit": "ratio",
                    "method": f"{code}_sentinel2_zonal_mean",
                    "source": os.environ.get("INDICATOR_SOURCE_LABEL", "desconhecido"),
                    "observed_at": observed_at,
                }
            )

    output_path = os.environ.get("INDICATORS_OUTPUT", DEFAULT_OUTPUT_PATH)
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    pd.DataFrame(records).to_parquet(output_path, index=False)
    context["ti"].xcom_push(key="indicators_path", value=output_path)
    return output_path


def validate_indicators(**context: Any) -> str:
    output_path = str(context["ti"].xcom_pull(task_ids="compute_plot_indices"))
    frame = pd.read_parquet(output_path)
    required = {"property_id", "element_id", "code", "value", "unit", "observed_at"}
    if not required.issubset(frame.columns):
        raise ValueError("Indicators output is missing required columns")
    return output_path


def persist_indicators(**context: Any) -> str:
    api_url = os.environ.get("AGRODIGITAL_API_URL")
    token = os.environ.get("AGRODIGITAL_SERVICE_TOKEN")
    source_id = os.environ.get("AGRODIGITAL_INDICATOR_SOURCE_ID")
    if not api_url or not token or not source_id:
        return "skipped"
    output_path = str(context["ti"].xcom_pull(task_ids="compute_plot_indices"))
    payload = build_indicator_payload(
        load_indicator_records(output_path),
        source_id=source_id,
        observed_at=_observation_timestamp(context),
    )
    result = persist_to_api(payload, api_url=api_url, token=token)
    context["ti"].xcom_push(key="indicator_persistence", value=result)
    return result


default_args = {
    "owner": "agrodigital",
    "start_date": datetime(2026, 1, 1),
    "retries": 3,
    "retry_delay": timedelta(minutes=20),
    "execution_timeout": timedelta(hours=3),
}

with DAG(
    dag_id="compute_indicators",
    description="Cálculo de NDVI e NDWI por talhão",
    schedule=timedelta(days=5),
    catchup=False,
    default_args=default_args,
    dagrun_timeout=timedelta(days=2),
    tags=["indicators", "ndvi", "ndwi", "plots"],
) as dag:
    compute_task = PythonOperator(
        task_id="compute_plot_indices",
        python_callable=compute_plot_indices,
    )
    validate_task = PythonOperator(
        task_id="validate_indicators",
        python_callable=validate_indicators,
    )
    persist_task = PythonOperator(
        task_id="persist_indicators",
        python_callable=persist_indicators,
    )
    compute_task >> validate_task >> persist_task
