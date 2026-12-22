"""Serviço de dados meteorológicos - INMET e NASA POWER.

Indicadores de observação: nunca afirmam diagnóstico, produtividade ou regularização.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from math import atan2, cos, radians, sin, sqrt
from typing import Any
from uuid import UUID

import httpx

from agrodigital.config import Settings


@dataclass
class ClimateObservation:
    """Observação meteorológica de uma fonte."""
    source: str
    observed_at: datetime
    latitude: float
    longitude: float
    temperature_c: float | None = None
    precipitation_mm: float | None = None
    humidity_percent: float | None = None
    wind_speed_ms: float | None = None
    wind_direction_deg: float | None = None
    solar_radiation_wm2: float | None = None


class ClimateService:
    """Serviço para buscar dados meteorológicos de múltiplas fontes."""

    INMET_BASE = "https://apitempo.inmet.gov.br"
    NASA_POWER_BASE = "https://power.larc.nasa.gov/api/temporal/daily/point"

    def __init__(self, settings: Settings, client: httpx.AsyncClient | None = None):
        self.settings = settings
        self._client = client

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is None:
            self._client = httpx.AsyncClient(timeout=30.0)
        return self._client

    async def close(self) -> None:
        if self._client is not None:
            await self._client.aclose()
            self._client = None

    # --- INMET ---
    async def fetch_inmet_stations_near(
        self, latitude: float, longitude: float, radius_km: float = 100
    ) -> list[dict[str, Any]]:
        """Busca estações INMET próximas às coordenadas."""
        client = await self._get_client()
        try:
            # INMET não tem endpoint direto de busca por coordenadas
            # Usamos a lista de estações e filtramos
            resp = await client.get(f"{self.INMET_BASE}/estacoes/T")
            resp.raise_for_status()
            stations = resp.json()

            nearby: list[dict[str, Any]] = []
            for station in stations:
                try:
                    lat = float(station.get("VL_LATITUDE", 0))
                    lon = float(station.get("VL_LONGITUDE", 0))
                    dist = self._haversine(latitude, longitude, lat, lon)
                    if dist <= radius_km:
                        station["distance_km"] = round(dist, 2)
                        nearby.append(station)
                except (ValueError, TypeError):
                    continue

            nearby.sort(key=lambda s: s.get("distance_km", 999))
            return nearby[:10]
        except httpx.HTTPError:
            return []

    async def fetch_inmet_daily(
        self,
        station_code: str,
        start: datetime,
        end: datetime,
    ) -> list[ClimateObservation]:
        """Busca dados diários de uma estação INMET."""
        client = await self._get_client()
        start_str = start.strftime("%Y-%m-%d")
        end_str = end.strftime("%Y-%m-%d")
        url = f"{self.INMET_BASE}/estacao/diaria/{start_str}/{end_str}/{station_code}"

        try:
            resp = await client.get(url)
            resp.raise_for_status()
            data = resp.json()

            observations: list[ClimateObservation] = []
            for record in data:
                try:
                    dt_str = record.get("DT_MEDICAO", "")
                    observed_at = datetime.fromisoformat(dt_str).replace(
                        tzinfo=timezone.utc
                    )
                    obs = ClimateObservation(
                        source="INMET",
                        observed_at=observed_at,
                        latitude=float(record.get("VL_LATITUDE", 0)),
                        longitude=float(record.get("VL_LONGITUDE", 0)),
                        temperature_c=self._safe_float(record.get("TEM_MED")),
                        precipitation_mm=self._safe_float(record.get("CHUVA")),
                        humidity_percent=self._safe_float(record.get("UMD_MED")),
                        wind_speed_ms=self._safe_float(record.get("VEN_VEL")),
                        wind_direction_deg=self._safe_float(record.get("VEN_DIR")),
                        solar_radiation_wm2=self._safe_float(record.get("RAD_GLO")),
                    )
                    observations.append(obs)
                except (ValueError, TypeError):
                    continue

            return observations
        except httpx.HTTPError:
            return []

    # --- NASA POWER ---
    async def fetch_nasa_power_daily(
        self,
        latitude: float,
        longitude: float,
        start: datetime,
        end: datetime,
    ) -> list[ClimateObservation]:
        """Busca dados diários da NASA POWER."""
        client = await self._get_client()
        params: dict[str, str] = {
            "parameters": "T2M,PRECTOTCORR,RH2M,WS2M,WD2M,ALLSKY_SFC_SW_DWN",
            "community": "AG",
            "latitude": str(latitude),
            "longitude": str(longitude),
            "start": start.strftime("%Y%m%d"),
            "end": end.strftime("%Y%m%d"),
            "format": "JSON",
        }

        try:
            resp = await client.get(self.NASA_POWER_BASE, params=params)
            resp.raise_for_status()
            data = resp.json()

            properties = data.get("properties", {})
            params_data = properties.get("parameter", {})

            temp = params_data.get("T2M", {})
            precip = params_data.get("PRECTOTCORR", {})
            humidity = params_data.get("RH2M", {})
            wind_speed = params_data.get("WS2M", {})
            wind_dir = params_data.get("WD2M", {})
            solar = params_data.get("ALLSKY_SFC_SW_DWN", {})

            dates = sorted(set(temp.keys()) | set(precip.keys()) | set(humidity.keys()))

            observations: list[ClimateObservation] = []
            for date_str in dates:
                try:
                    dt = datetime.strptime(date_str, "%Y%m%d").replace(
                        tzinfo=timezone.utc
                    )
                    obs = ClimateObservation(
                        source="NASA_POWER",
                        observed_at=dt,
                        latitude=latitude,
                        longitude=longitude,
                        temperature_c=temp.get(date_str),
                        precipitation_mm=precip.get(date_str),
                        humidity_percent=humidity.get(date_str),
                        wind_speed_ms=wind_speed.get(date_str),
                        wind_direction_deg=wind_dir.get(date_str),
                        solar_radiation_wm2=solar.get(date_str),
                    )
                    observations.append(obs)
                except (ValueError, TypeError):
                    continue

            return observations
        except httpx.HTTPError:
            return []

    # --- Previsão (Open-Meteo) ---
    FORECAST_BASE = "https://api.open-meteo.com/v1/forecast"
    FORECAST_DISCLAIMER = (
        "Previsão meteorológica de referência (Open-Meteo, modelos ECMWF/ICON). "
        "É uma estimativa de apoio ao acompanhamento, não diagnóstico agronômico, "
        "recomendação de planting nem substituto de boletins oficiais INMET/CEMADEN."
    )

    async def fetch_forecast(
        self, latitude: float, longitude: float, days: int = 7
    ) -> dict[str, Any]:
        """Busca previsão diária de até 16 dias via Open-Meteo (sem chave)."""
        forecast_days = max(1, min(16, days))
        client = await self._get_client()
        params: dict[str, str | int | float] = {
            "latitude": float(latitude),
            "longitude": float(longitude),
            "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max",
            "forecast_days": forecast_days,
            "timezone": "auto",
        }
        try:
            resp = await client.get(self.FORECAST_BASE, params=params)
            resp.raise_for_status()
            payload = resp.json()
        except httpx.HTTPError as exc:
            return {
                "available": False,
                "reason": f"Fonte de previsão indisponível: {exc!s}",
                "source": "Open-Meteo Forecast",
                "generated_at": datetime.now(timezone.utc),
                "days": [],
                "disclaimer": self.FORECAST_DISCLAIMER,
            }

        daily = payload.get("daily") or {}
        dates = daily.get("time") or []
        tmax = daily.get("temperature_2m_max") or []
        tmin = daily.get("temperature_2m_min") or []
        rain = daily.get("precipitation_sum") or []
        wind = daily.get("wind_speed_10m_max") or []
        entries = [
            {
                "date": date,
                "temperature_max_c": self._safe_float(tmax[i]) if i < len(tmax) else None,
                "temperature_min_c": self._safe_float(tmin[i]) if i < len(tmin) else None,
                "precipitation_mm": self._safe_float(rain[i]) if i < len(rain) else None,
                "wind_speed_max_ms": self._safe_float(wind[i]) if i < len(wind) else None,
            }
            for i, date in enumerate(dates)
        ]
        return {
            "available": True,
            "source": "Open-Meteo Forecast (ECMWF/ICON)",
            "method": "previsao_diaria_grade_modelo_global",
            "generated_at": datetime.now(timezone.utc),
            "latitude": latitude,
            "longitude": longitude,
            "days": entries,
            "disclaimer": self.FORECAST_DISCLAIMER,
        }

    # --- Helpers ---
    @staticmethod
    def _safe_float(value: Any) -> float | None:
        if value is None or value == "":
            return None
        try:
            f = float(value)
            if f == -999 or f == -999.9:  # INMET missing value
                return None
            return f
        except (ValueError, TypeError):
            return None

    @staticmethod
    def _haversine(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """Distância em km entre dois pontos (fórmula haversine)."""
        R = 6371.0
        lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
        dlat = lat2 - lat1
        dlon = lon2 - lon1
        a = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
        c = 2 * atan2(sqrt(a), sqrt(1 - a))
        return R * c

    # --- Interface unificada ---
    async def fetch_climate_for_property(
        self,
        property_id: UUID,
        latitude: float,
        longitude: float,
        start: datetime,
        end: datetime,
    ) -> list[ClimateObservation]:
        """Busca dados climáticos combinando fontes disponíveis."""
        # Tenta INMET primeiro (dados de estação real)
        stations = await self.fetch_inmet_stations_near(latitude, longitude)
        inmet_obs: list[ClimateObservation] = []
        if stations:
            nearest = stations[0]
            inmet_obs = await self.fetch_inmet_daily(
                str(nearest.get("CD_ESTACAO", "")),
                start,
                end,
            )

        # NASA POWER como fallback/complemento
        nasa_obs = await self.fetch_nasa_power_daily(latitude, longitude, start, end)

        # Combina priorizando INMET (dados de estação real)
        combined: dict[str, ClimateObservation] = {}
        for obs in inmet_obs:
            key = obs.observed_at.date().isoformat()
            combined[key] = obs
        for obs in nasa_obs:
            key = obs.observed_at.date().isoformat()
            if key not in combined:
                combined[key] = obs

        return sorted(combined.values(), key=lambda o: o.observed_at)


def get_climate_service(settings: Settings) -> ClimateService:
    """Factory para ClimateService."""
    return ClimateService(settings)


def climate_observation_to_dict(obs: ClimateObservation) -> dict[str, Any]:
    d = asdict(obs)
    d["observed_at"] = obs.observed_at.isoformat()
    return d