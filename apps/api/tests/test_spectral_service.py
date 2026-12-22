"""Testes unitarios para o servico de indices espectrais (AGD-011 a 014)."""
from __future__ import annotations

import pytest

from agrodigital.services.spectral import SpectralIndexResult, compute_spectral_indices


def test_ndvi_positive_for_healthy_vegetation():
    red = [0.05, 0.06, 0.04]
    nir = [0.50, 0.55, 0.48]
    result = compute_spectral_indices(red, nir)
    assert "NDVI" in result
    ndvi = result["NDVI"]
    assert ndvi.code == "NDVI"
    assert ndvi.value is not None
    assert ndvi.value > 0.5  # vegetacao saudavel tem NDVI alto
    assert ndvi.method == "NDVI_sentinel2_zonal_mean"


def test_ndvi_negative_for_water():
    red = [0.10, 0.12, 0.08]
    nir = [0.02, 0.01, 0.03]
    result = compute_spectral_indices(red, nir)
    ndvi = result["NDVI"]
    assert ndvi.value is not None
    assert ndvi.value < 0  # agua tem NDVI negativo


def test_ndwi_requires_green_band():
    red = [0.05, 0.06]
    nir = [0.50, 0.55]
    result = compute_spectral_indices(red, nir)
    assert "NDWI" not in result


def test_ndwi_positive_for_water():
    red = [0.05, 0.06]
    nir = [0.02, 0.01]
    green = [0.15, 0.18]
    result = compute_spectral_indices(red, nir, green)
    assert "NDWI" in result
    ndwi = result["NDWI"]
    assert ndwi.code == "NDWI"
    assert ndwi.value is not None
    assert ndwi.value > 0  # agua tem NDWI positivo


def test_ndvi_rejects_mismatched_band_sizes():
    red = [0.05, 0.06]
    nir = [0.50, 0.55, 0.48]
    with pytest.raises(ValueError, match="mesmo tamanho"):
        compute_spectral_indices(red, nir)


def test_ndwi_rejects_mismatched_green_size():
    red = [0.05, 0.06]
    nir = [0.50, 0.55]
    green = [0.15]
    with pytest.raises(ValueError, match="mesmo tamanho"):
        compute_spectral_indices(red, nir, green)


def test_cloud_mask_excludes_pixels():
    red = [0.05, 0.06, 0.04]
    nir = [0.50, 0.55, 0.48]
    cloud_mask = [False, True, False]  # meio pixel nublado
    result = compute_spectral_indices(red, nir, cloud_mask=cloud_mask)
    ndvi = result["NDVI"]
    assert ndvi.valid_pixel_count == 2  # apenas pixels nao nublados


def test_spectral_index_result_to_dict():
    result = SpectralIndexResult(
        code="NDVI",
        value=0.65,
        pixel_count=100,
        valid_pixel_count=90,
    )
    d = {
        "code": result.code,
        "value": result.value,
        "unit": result.unit,
        "method": result.method,
        "pixel_count": result.pixel_count,
        "valid_pixel_count": result.valid_pixel_count,
    }
    assert d["code"] == "NDVI"
    assert d["value"] == 0.65
    assert d["unit"] == "ratio"
    assert d["pixel_count"] == 100
    assert d["valid_pixel_count"] == 90


def test_all_nan_returns_none():
    red = [float("nan"), float("nan")]
    nir = [float("nan"), float("nan")]
    result = compute_spectral_indices(red, nir)
    ndvi = result["NDVI"]
    assert ndvi.value is None
    assert ndvi.valid_pixel_count == 0
