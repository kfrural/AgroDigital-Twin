import numpy as np
import pytest
from affine import Affine

from agrodigital.services.geometry import vectorize_water_from_ndwi


def test_vectorize_water_from_ndwi_basic():
    # Array 10x10: quadrado central 4x4 com NDWI=0.5 (água), resto -0.1
    arr = np.full((10, 10), -0.1, dtype=np.float64)
    arr[3:7, 3:7] = 0.5
    transform = Affine.translation(-44.0, -20.0) * Affine.scale(0.001, -0.001)
    polys = vectorize_water_from_ndwi(arr, transform, "EPSG:4326", threshold=0.1, min_area_ha=0.001)
    assert len(polys) == 1
    assert polys[0].area > 0  # área em graus²


def test_vectorize_water_from_ndwi_no_water():
    # Todo array com NDWI baixo (sem água)
    arr = np.full((10, 10), -0.2, dtype=np.float64)
    transform = Affine.translation(-44.0, -20.0) * Affine.scale(0.001, -0.001)
    polys = vectorize_water_from_ndwi(arr, transform, "EPSG:4326", threshold=0.1, min_area_ha=0.001)
    assert len(polys) == 0


def test_vectorize_water_from_ndwi_multiple_bodies():
    # Dois corpos d'água separados
    arr = np.full((20, 20), -0.1, dtype=np.float64)
    arr[3:7, 3:7] = 0.5   # corpo 1
    arr[12:16, 12:16] = 0.6  # corpo 2
    transform = Affine.translation(-44.0, -20.0) * Affine.scale(0.001, -0.001)
    polys = vectorize_water_from_ndwi(arr, transform, "EPSG:4326", threshold=0.1, min_area_ha=0.001)
    assert len(polys) == 2
    for poly in polys:
        assert poly.area > 0
        assert poly.is_valid


def test_vectorize_water_from_ndwi_nan_handling():
    # Array com NaN (nuvens/dados faltantes)
    arr = np.full((10, 10), -0.1, dtype=np.float64)
    arr[3:7, 3:7] = 0.5
    arr[0, 0] = np.nan
    arr[9, 9] = np.nan
    transform = Affine.translation(-44.0, -20.0) * Affine.scale(0.001, -0.001)
    polys = vectorize_water_from_ndwi(arr, transform, "EPSG:4326", threshold=0.1, min_area_ha=0.001)
    assert len(polys) == 1
    assert polys[0].is_valid


def test_vectorize_water_from_ndwi_min_area_filter():
    # Corpo d'água muito pequeno (menos que min_area_ha)
    arr = np.full((100, 100), -0.1, dtype=np.float64)
    # 2x2 pixels = área muito pequena
    arr[50:52, 50:52] = 0.5
    transform = Affine.translation(-44.0, -20.0) * Affine.scale(0.0001, -0.0001)  # pixels menores
    polys = vectorize_water_from_ndwi(arr, transform, "EPSG:4326", threshold=0.1, min_area_ha=0.01)
    assert len(polys) == 0  # filtrado por área mínima


def test_vectorize_water_from_ndwi_simplification():
    # Verifica que polígonos são simplificados
    arr = np.full((20, 20), -0.1, dtype=np.float64)
    arr[5:15, 5:15] = 0.5
    transform = Affine.translation(-44.0, -20.0) * Affine.scale(0.001, -0.001)
    polys = vectorize_water_from_ndwi(arr, transform, "EPSG:4326", threshold=0.1, min_area_ha=0.001)
    assert len(polys) == 1
    # Polígono simplificado deve ter menos vértices que o grid original
    assert len(list(polys[0].exterior.coords)) < 100


if __name__ == "__main__":
    pytest.main([__file__, "-v"])