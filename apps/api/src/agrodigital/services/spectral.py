"""Calculo de indices espectrais (NDVI, NDWI) a partir de bandas de refletancia.

Os indices sao indicadores de observacao: nunca afirmam diagnóstico,
produtividade ou regularizacao ambiental.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np

from agrodigital.services.indices import ndvi, ndwi


@dataclass
class SpectralBand:
    """Banda espectral de refletancia."""

    name: str
    values: list[float]


@dataclass
class SpectralIndexResult:
    """Resultado do calculo de um indice espectral."""

    code: str
    value: float | None
    unit: str = "ratio"
    method: str = ""
    pixel_count: int = 0
    valid_pixel_count: int = 0


def _safe_mean(values: np.ndarray) -> float | None:
    finite = values[np.isfinite(values)]
    if finite.size == 0:
        return None
    return float(np.mean(finite))


def compute_spectral_indices(
    red: list[float],
    nir: list[float],
    green: list[float] | None = None,
    *,
    cloud_mask: list[bool] | None = None,
) -> dict[str, SpectralIndexResult]:
    """Calcula NDVI e NDWI a partir de listas de refletancia.

    Args:
        red: Valores da banda vermelha (B04).
        nir: Valores da banda proximo ao infravermelho (B08).
        green: Valores da banda verde (B03), necessaria para NDWI.
        cloud_mask: Mascara de nuvens (True = nublado, ignorado).

    Returns:
        Dicionario com chaves "NDVI" e (opcional) "NDWI".
    """
    red_array = np.asarray(red, dtype=np.float64)
    nir_array = np.asarray(nir, dtype=np.float64)

    if red_array.shape != nir_array.shape:
        raise ValueError("Bandas red e nir devem ter o mesmo tamanho")

    mask: np.ndarray | None = None
    if cloud_mask is not None:
        mask = np.asarray(cloud_mask, dtype=bool)
        if mask.shape != red_array.shape:
            raise ValueError("cloud_mask deve ter o mesmo tamanho das bandas")

    results: dict[str, SpectralIndexResult] = {}

    # NDVI = (NIR - Red) / (NIR + Red)
    ndvi_array = ndvi(red_array, nir_array, cloud_mask=mask)
    results["NDVI"] = SpectralIndexResult(
        code="NDVI",
        value=_safe_mean(ndvi_array),
        method="NDVI_sentinel2_zonal_mean",
        pixel_count=int(red_array.size),
        valid_pixel_count=int(np.count_nonzero(np.isfinite(ndvi_array))),
    )

    # NDWI = (Green - NIR) / (Green + NIR)
    if green is not None:
        green_array = np.asarray(green, dtype=np.float64)
        if green_array.shape != red_array.shape:
            raise ValueError("Banda green deve ter o mesmo tamanho das demais")
        ndwi_array = ndwi(green_array, nir_array, cloud_mask=mask)
        results["NDWI"] = SpectralIndexResult(
            code="NDWI",
            value=_safe_mean(ndwi_array),
            method="NDWI_sentinel2_zonal_mean",
            pixel_count=int(red_array.size),
            valid_pixel_count=int(np.count_nonzero(np.isfinite(ndwi_array))),
        )

    return results


def spectral_index_to_dict(result: SpectralIndexResult) -> dict[str, Any]:
    """Converte SpectralIndexResult em dicionario serializavel."""
    return {
        "code": result.code,
        "value": result.value,
        "unit": result.unit,
        "method": result.method,
        "pixel_count": result.pixel_count,
        "valid_pixel_count": result.valid_pixel_count,
    }


__all__ = [
    "SpectralBand",
    "SpectralIndexResult",
    "compute_spectral_indices",
    "spectral_index_to_dict",
]
