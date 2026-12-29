"""Serviço de séries temporais NDVI e NDWI.

Indicadores de observação: nunca afirmam diagnóstico, produtividade ou regularização.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Any
from uuid import UUID

import numpy as np
from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.models import Indicator


@dataclass
class NdviDataPoint:
    date: datetime
    value: float | None
    element_id: UUID | None
    cloud_cover_percent: float | None


class NdviTimeSeriesService:
    def __init__(self, session: Session):
        self.session = session

    def get_ndvi_timeseries(
        self,
        property_id: UUID,
        element_id: UUID | None,
        start_date: datetime,
        end_date: datetime,
        interpolate: bool = True,
        max_cloud_cover: float | None = 20.0,
        include_ndwi: bool = False,
    ) -> dict[str, Any]:
        ndvi_points = self._collect_points(
            property_id, element_id, start_date, end_date, "NDVI", max_cloud_cover, interpolate
        )
        ndwi_points = (
            self._collect_points(
                property_id, element_id, start_date, end_date, "NDWI", max_cloud_cover, interpolate
            )
            if include_ndwi
            else []
        )
        valid_points = sum(1 for p in ndvi_points if p["value"] is not None)
        quality = self._assess_quality(valid_points, len(ndvi_points))
        method = "NDVI_sentinel2_zonal_mean"
        if interpolate:
            method += "_interpolated"
        return {
            "property_id": property_id,
            "element_id": element_id,
            "code": "NDVI",
            "unit": "ratio",
            "method": method,
            "data_points": ndvi_points,
            "ndwi_points": ndwi_points,
            "start_date": start_date,
            "end_date": end_date,
            "data_quality": quality,
            "interpolation_used": interpolate,
        }

    def _collect_points(
        self,
        property_id: UUID,
        element_id: UUID | None,
        start_date: datetime,
        end_date: datetime,
        code: str,
        max_cloud_cover: float | None,
        interpolate: bool,
    ) -> list[dict[str, Any]]:
        stmt = select(Indicator).where(
            Indicator.property_id == property_id,
            Indicator.code == code,
            Indicator.computed_at >= start_date,
            Indicator.computed_at <= end_date,
        )
        if element_id:
            stmt = stmt.where(Indicator.element_id == element_id)
        stmt = stmt.order_by(Indicator.computed_at.asc())
        records = self.session.scalars(stmt).all()

        data_points: list[dict[str, Any]] = []
        for record in records:
            cloud_cover = None
            if record.element and record.element.attributes:
                cc_raw = record.element.attributes.get("cloud_cover_percent")
                if cc_raw is not None:
                    try:
                        cloud_cover = float(str(cc_raw))
                    except (ValueError, TypeError):
                        cloud_cover = None
            if max_cloud_cover is not None and cloud_cover is not None:
                if cloud_cover > max_cloud_cover:
                    continue
            data_points.append(
                {
                    "date": record.computed_at,
                    "value": record.value,
                    "element_id": str(record.element_id) if record.element_id else None,
                    "cloud_cover_percent": cloud_cover,
                }
            )
        if interpolate:
            data_points = self._interpolate_missing(data_points)
        return data_points

    def _interpolate_missing(self, data_points: list[dict[str, Any]]) -> list[dict[str, Any]]:
        if not data_points:
            return data_points
        dates = [p["date"] for p in data_points]
        values = np.array([p["value"] if p["value"] is not None else np.nan for p in data_points])
        timestamps = np.array([d.timestamp() for d in dates])
        valid_mask = ~np.isnan(values)
        if np.sum(valid_mask) < 2:
            return data_points
        interpolated_values = np.interp(timestamps, timestamps[valid_mask], values[valid_mask])
        result = []
        for i, dp in enumerate(data_points):
            new_point = dp.copy()
            if np.isnan(values[i]):
                new_point["value"] = float(interpolated_values[i])
            result.append(new_point)
        return result

    def _assess_quality(self, valid_points: int, total_points: int) -> str:
        if total_points == 0:
            return "no_data"
        ratio = valid_points / total_points
        if ratio >= 0.8:
            return "good"
        elif ratio >= 0.5:
            return "partial"
        return "poor"


def get_ndvi_timeseries_service(session: Session) -> NdviTimeSeriesService:
    return NdviTimeSeriesService(session)
