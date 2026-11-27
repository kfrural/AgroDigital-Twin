from __future__ import annotations

import os
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

import pandas as pd
from airflow import DAG
from airflow.operators.python import PythonOperator

DEFAULT_INMET_PATH = "/opt/airflow/data/climate/inmet.csv"
DEFAULT_NASA_PATH = "/opt/airflow/data/climate/nasa_power.csv"
DEFAULT_OUTPUT_PATH = "/opt/airflow/data/climate/climate.parquet"


def normalize_climate_source(**context: Any) -> str:
    source = os.environ.get("CLIMATE_SOURCE", "INMET").upper()
    if source in {"INMET", "INMET_STATION"}:
        input_path = os.environ.get("INMET_PATH", DEFAULT_INMET_PATH)
        frame = pd.read_csv(input_path, sep=";", parse_dates=["data"])
        frame = frame.rename(
            columns={
                "data": "date",
                "precipitacao": "precipitation_mm",
                "temp_max": "temperature_max_c",
                "temp_min": "temperature_min_c",
                "umidade": "relative_humidity_pct",
                "radiacao": "solar_radiation_kj_m2",
                "vento": "wind_speed_m_s",
            }
        )
    elif source in {"NASA_POWER", "NASA"}:
        input_path = os.environ.get("NASA_POWER_PATH", DEFAULT_NASA_PATH)
        frame = pd.read_csv(input_path, parse_dates=["date"])
        frame = frame.rename(
            columns={
                "precipitation": "precipitation_mm",
                "t2m_max": "temperature_max_c",
                "t2m_min": "temperature_min_c",
                "rh2m": "relative_humidity_pct",
                "allsky_sfc_sw_dwn": "solar_radiation_kj_m2",
                "ws10m": "wind_speed_m_s",
            }
        )
    else:
        raise ValueError(f"Unsupported CLIMATE_SOURCE: {source}")
    output_path = os.environ.get("CLIMATE_OUTPUT_PATH", DEFAULT_OUTPUT_PATH)
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    frame["source"] = source
    frame.to_parquet(output_path, index=False)
    context["ti"].xcom_push(key="climate_path", value=output_path)
    return output_path


def compute_climate_indicators(**context: Any) -> str:
    input_path = str(context["ti"].xcom_pull(task_ids="normalize_climate_source"))
    frame = pd.read_parquet(input_path)
    if "date" not in frame.columns or "precipitation_mm" not in frame.columns:
        raise ValueError("Climate data requires date and precipitation_mm columns")
    frame = frame.sort_values("date").reset_index(drop=True)
    dry_day = frame["precipitation_mm"].fillna(0.0) < 1.0
    frame["dry_streak_days"] = dry_day.groupby(
        (~dry_day).cumsum(),
    ).cumsum()
    frame["rolling_precipitation_7d_mm"] = (
        frame["precipitation_mm"].rolling(7, min_periods=1).sum()
    )
    output_path = str(
        Path(input_path).with_name(f"{Path(input_path).stem}_indicators.parquet")
    )
    frame.to_parquet(output_path, index=False)
    return output_path


default_args = {
    "owner": "agrodigital",
    "start_date": datetime(2026, 1, 1),
    "retries": 2,
    "retry_delay": timedelta(minutes=15),
    "execution_timeout": timedelta(hours=1),
}

with DAG(
    dag_id="update_climate",
    description="Atualização de clima INMET e NASA POWER",
    schedule=timedelta(days=1),
    catchup=False,
    default_args=default_args,
    dagrun_timeout=timedelta(days=1),
    tags=["climate", "inmet", "nasa-power"],
) as dag:
    normalize_task = PythonOperator(
        task_id="normalize_climate_source",
        python_callable=normalize_climate_source,
    )
    indicators_task = PythonOperator(
        task_id="compute_climate_indicators",
        python_callable=compute_climate_indicators,
    )
    normalize_task >> indicators_task
