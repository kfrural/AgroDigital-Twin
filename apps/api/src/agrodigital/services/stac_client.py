"""Cliente STAC para busca e download de cenas Sentinel-2.

Integração com Planetary Computer STAC API e Copernicus Data Space Ecosystem.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from uuid import UUID

import pystac
import pystac_client
from shapely.geometry import mapping

from agrodigital.config import Settings


@dataclass
class StacSearchParams:
    """Parâmetros de busca STAC."""
    geometry: dict[str, Any]
    start_date: datetime
    end_date: datetime
    collections: list[str] | None = None
    max_cloud_cover: float = 20.0
    limit: int = 10


@dataclass
class SentinelScene:
    """Cena Sentinel-2 processada."""
    id: str
    datetime: datetime
    geometry: dict[str, Any]
    cloud_cover: float
    assets: dict[str, str]  # band -> href
    metadata: dict[str, Any]


class StacClient:
    """Cliente para busca e download de cenas Sentinel-2 via STAC."""

    def __init__(self, settings: Settings):
        self.settings = settings
        self._client: pystac_client.Client | None = None

    async def _get_client(self) -> pystac_client.Client:
        if self._client is None:
            # Tenta Planetary Computer primeiro (gratuito, global)
            try:
                # pystac_client 0.9+ não tem mais modifiers
                self._client = pystac_client.Client.open(
                    "https://planetarycomputer.microsoft.com/api/stac/v1",
                )
            except Exception:
                # Fallback para Copernicus Data Space (requer auth)
                pass
        if self._client is None:
            raise RuntimeError("Não foi possível conectar ao STAC API")
        return self._client

    async def search_sentinel2(
        self,
        geometry: dict[str, Any],
        start_date: datetime,
        end_date: datetime,
        max_cloud_cover: float = 20.0,
        limit: int = 10,
    ) -> list[SentinelScene]:
        """Busca cenas Sentinel-2 que intersectam a geometria."""
        client = await self._get_client()
        
        search_params = {
            "collections": ["sentinel-2-l2a"],
            "intersects": geometry,
            "datetime": f"{start_date.isoformat()}/{end_date.isoformat()}",
            "query": {
                "eo:cloud_cover": {"lt": max_cloud_cover},
            },
            "limit": limit,
        }

        search = client.search(**search_params)  # type: ignore[arg-type]
        items = list(search.items())

        scenes = []
        for item in items:
            scene = self._parse_sentinel_item(item)
            if scene:
                scenes.append(scene)

        return scenes

    def _parse_sentinel_item(self, item: pystac.Item) -> SentinelScene | None:
        """Extrai informações relevantes de um item STAC."""
        try:
            assets = {}
            for key, asset in item.assets.items():
                if key in ("B02", "B03", "B04", "B08", "B11", "B12", "SCL", "cloud_probability"):
                    assets[key] = asset.href

            return SentinelScene(
                id=item.id,
                datetime=item.datetime or datetime.now(timezone.utc),
                geometry=mapping(item.geometry) if item.geometry else {},
                cloud_cover=item.properties.get("eo:cloud_cover", 0),
                assets=assets,
                metadata=item.properties,
            )
        except Exception:
            return None

    async def download_band(
        self,
        scene: SentinelScene,
        band: str,
        output_path: str,
        geometry: dict[str, Any] | None = None,
    ) -> str:
        """Baixa uma banda específica para output_path.

        O recorte por geometria depende de leitura raster (rasterio) e não é
        aplicado nesta versão; a banda completa é armazenada em cache local.
        """
        import httpx

        href = scene.assets.get(band)
        if not href:
            raise ValueError(f"Banda {band} não disponível na cena {scene.id}")

        target = Path(output_path)
        target.parent.mkdir(parents=True, exist_ok=True)
        if not target.exists() or target.stat().st_size == 0:
            signed_href = await self._sign_href(href)
            async with httpx.AsyncClient(timeout=120.0, follow_redirects=True) as client:
                async with client.stream("GET", signed_href) as response:
                    response.raise_for_status()
                    with target.open("wb") as file:
                        async for chunk in response.aiter_bytes():
                            file.write(chunk)
        return str(target)

    async def _sign_href(self, href: str) -> str:
        """Aplica assinatura Planetary Computer quando aplicável."""
        if "planetarycomputer.microsoft.com/api/stac/v1" not in href:
            return href
        try:
            import planetary_computer

            return planetary_computer.sign(href)
        except Exception:
            return href


class SentinelProcessor:
    """Processador de cenas Sentinel-2 para geração de índices."""

    def __init__(self, settings: Settings):
        self.settings = settings
        self.stac_client = StacClient(settings)

    async def process_property_scene(
        self,
        property_id: UUID,
        geometry: dict[str, Any],
        start_date: datetime,
        end_date: datetime,
    ) -> dict[str, Any]:
        """Processa uma cena completa para uma propriedade."""
        # Busca melhor cena disponível
        scenes = await self.stac_client.search_sentinel2(
            geometry=geometry,
            start_date=start_date,
            end_date=end_date,
            max_cloud_cover=self.settings.sentinel_max_cloud_cover,
            limit=1,
        )

        if not scenes:
            raise ValueError("Nenhuma cena Sentinel-2 disponível para o período")

        scene = scenes[0]

        cache_dir = Path(getattr(self.settings, "model_dir", "data")) / "sentinel_cache" / str(property_id) / scene.id
        bands = ["B02", "B03", "B04", "B08", "B11", "B12", "SCL"]
        band_paths: dict[str, str] = {}
        errors: dict[str, str] = {}
        for band in bands:
            try:
                band_paths[band] = await self.stac_client.download_band(
                    scene, band, str(cache_dir / f"{band}.tif"), geometry
                )
            except Exception as exc:
                errors[band] = str(exc)

        return {
            "scene_id": scene.id,
            "datetime": scene.datetime.isoformat(),
            "cloud_cover": scene.cloud_cover,
            "band_paths": band_paths,
            "errors": errors,
            "clipped": False,
            "geometry": geometry,
        }


def get_stac_client(settings: Settings) -> StacClient:
    return StacClient(settings)


def get_sentinel_processor(settings: Settings) -> SentinelProcessor:
    return SentinelProcessor(settings)