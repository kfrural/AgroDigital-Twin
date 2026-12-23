"""Serviço de séries temporais NDVI.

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
    """Ponto de dados NDVI."""
    date: datetime
    value: float | None
    element_id: UUID | None
    cloud_cover_percent: float | None


class NdviTimeSeriesService:
    """Serviço para geração de séries temporais NDVI."""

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
    ) -> dict[str, Any]:
        """Gera série temporal NDVI para uma propriedade/elemento."""
        
        # Busca indicadores NDVI no período
        stmt = select(Indicator).where(
            Indicator.property_id == property_id,
            Indicator.code == "NDVI",
            Indicator.computed_at >= start_date,
            Indicator.computed_at <= end_date,
        )
        
        if element_id:
            stmt = stmt.where(Indicator.element_id == element_id)
        
        stmt = stmt.order_by(Indicator.computed_at.asc())
        records = self.session.scalars(stmt).all()

        if not records:
            return self._empty_response(property_id, element_id, start_date, end_date)

        # Converte para pontos de dados
        data_points: list[dict[str, Any]] = []
        for record in records:
            # Busca cloud_cover do elemento relacionado (se houver)
            cloud_cover = None
            if record.element:
                cc_raw = record.element.attributes.get("cloud_cover_percent") if record.element.attributes else None
                if cc_raw is not None:
                    try:
                        cloud_cover = float(str(cc_raw))
                    except (ValueError, TypeError):
                        cloud_cover = None
            
            # Filtra por cobertura de nuvem se especificado
            if max_cloud_cover is not None and cloud_cover is not None:
                if cloud_cover > max_cloud_cover:
                    continue

            data_points.append({
                "date": record.computed_at,
                "value": record.value,
                "element_id": str(record.element_id) if record.element_id else None,
                "cloud_cover_percent": cloud_cover,
            })

        if not data_points:
            return self._empty_response(property_id, element_id, start_date, end_date)

        # Interpola valores nulos se solicitado
        if interpolate:
            data_points = self._interpolate_missing(data_points)

        # Calcula qualidade dos dados
        total_points = len(data_points)
        valid_points = sum(1 for p in data_points if p["value"] is not None)
        quality = self._assess_quality(valid_points, total_points)

        # Método usado
        method = "NDVI_sentinel2_zonal_mean"
        if interpolate:
            method += "_interpolated"

        return {
            "property_id": property_id,
            "element_id": element_id,
            "code": "NDVI",
            "unit": "ratio",
            "method": method,
            "data_points": [
                {
                    "date": p["date"],
                    "value": p["value"],
                    "element_id": p["element_id"],
                    "cloud_cover_percent": p["cloud_cover_percent"],
                }
                for p in data_points
            ],
            "start_date": start_date,
            "end_date": end_date,
            "data_quality": quality,
            "interpolation_used": interpolate,
        }

    def _empty_response(
        self,
        property_id: UUID,
        element_id: UUID | None,
        start_date: datetime,
        end_date: datetime,
    ) -> dict[str, Any]:
        return {
            "property_id": property_id,
            "element_id": element_id,
            "code": "NDVI",
            "unit": "ratio",
            "method": "NDVI_sentinel2_zonal_mean",
            "data_points": [],
            "start_date": start_date,
            "end_date": end_date,
            "data_quality": "no_data",
            "interpolation_used": False,
        }

    def _interpolate_missing(self, data_points: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """Interpola linearmente valores nulos (NaN)."""
        if not data_points:
            return data_points

        # Extrai arrays
        dates = [p["date"] for p in data_points]
        values = np.array([p["value"] if p["value"] is not None else np.nan for p in data_points])

        # Converte datas para timestamps numéricos para interpolação
        timestamps = np.array([d.timestamp() for d in dates])

        # Máscara de valores válidos
        valid_mask = ~np.isnan(values)

        if np.sum(valid_mask) < 2:
            # Menos de 2 pontos válidos, não pode interpolar
            return data_points

        # Interpolação linear
        interpolated_values = np.interp(timestamps, timestamps[valid_mask], values[valid_mask])

        # Reconstrói pontos
        result = []
        for i, dp in enumerate(data_points):
            new_point = dp.copy()
            if np.isnan(values[i]):
                new_point["value"] = float(interpolated_values[i])
            result.append(new_point)

        return result

    def _assess_quality(self, valid_points: int, total_points: int) -> str:
        """Avalia qualidade dos dados baseada na completude."""
        if total_points == 0:
            return "no_data"
        ratio = valid_points / total_points
        if ratio >= 0.8:
            return "good"
        elif ratio >= 0.5:
            return "partial"
        return "poor"


def get_ndvi_timeseries_service(session: Session) -> NdviTimeSeriesService:
    """Factory para NdviTimeSeriesService."""
    return NdviTimeSeriesService(session)