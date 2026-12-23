"""Indices espectrais (NDVI, NDWI) como funcoes puras.

Indicadores de observacao: nunca afirmam diagnostico, produtividade ou
regularizacao ambiental.
"""
from __future__ import annotations

import numpy as np
from numpy.typing import ArrayLike, NDArray

FloatArray = NDArray[np.float64]
MaskArray = NDArray[np.bool_]


def _as_float_array(values: ArrayLike, name: str) -> FloatArray:
    array = np.asarray(values)
    if array.size == 0:
        raise ValueError(f"{name} must not be empty")
    if not np.issubdtype(array.dtype, np.number):
        raise TypeError(f"{name} must contain numeric values")
    return np.asarray(array, dtype=np.float64)


def _as_cloud_mask(
    cloud_mask: ArrayLike | None,
    shape: tuple[int, ...],
) -> MaskArray | None:
    if cloud_mask is None:
        return None
    mask = np.asarray(cloud_mask)
    if mask.shape != shape:
        raise ValueError("cloud_mask must have the same shape as the bands")
    if not np.issubdtype(mask.dtype, np.number) and not np.issubdtype(
        mask.dtype,
        np.bool_,
    ):
        raise TypeError("cloud_mask must be boolean or numeric")
    return np.asarray(mask, dtype=bool)


def _validate_pair(
    first: ArrayLike,
    second: ArrayLike,
    cloud_mask: ArrayLike | None,
    first_name: str,
    second_name: str,
) -> tuple[FloatArray, FloatArray, MaskArray | None]:
    first_array = _as_float_array(first, first_name)
    second_array = _as_float_array(second, second_name)
    if first_array.shape != second_array.shape:
        raise ValueError(f"{first_name} and {second_name} must have the same shape")
    mask = _as_cloud_mask(cloud_mask, first_array.shape)
    return first_array, second_array, mask


def _safe_ratio(
    numerator: FloatArray,
    denominator: FloatArray,
    cloud_mask: MaskArray | None,
) -> FloatArray:
    with np.errstate(divide="ignore", invalid="ignore"):
        result = numerator / denominator
    result[denominator == 0] = np.nan
    result[~np.isfinite(result)] = np.nan
    if cloud_mask is not None:
        result[cloud_mask] = np.nan
    return result


def ndvi(
    red: ArrayLike,
    nir: ArrayLike,
    *,
    cloud_mask: ArrayLike | None = None,
) -> FloatArray:
    """NDVI = (NIR - Red) / (NIR + Red)."""
    red_array, nir_array, mask = _validate_pair(
        red, nir, cloud_mask, "red", "nir"
    )
    return _safe_ratio(nir_array - red_array, nir_array + red_array, mask)


def ndwi(
    green: ArrayLike,
    nir: ArrayLike,
    *,
    cloud_mask: ArrayLike | None = None,
) -> FloatArray:
    """NDWI = (Green - NIR) / (Green + NIR)."""
    green_array, nir_array, mask = _validate_pair(
        green, nir, cloud_mask, "green", "nir"
    )
    return _safe_ratio(green_array - nir_array, green_array + nir_array, mask)


__all__ = ["ndvi", "ndwi"]
