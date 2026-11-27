import numpy as np
import pytest
from geo.indices import ndvi, ndwi


def test_ndvi_known_values() -> None:
    red = np.array([[0.1, 0.2]])
    nir = np.array([[0.5, 0.6]])
    np.testing.assert_allclose(
        ndvi(red, nir),
        np.array([[2.0 / 3.0, 0.5]]),
        rtol=1e-12,
    )


def test_ndwi_known_values() -> None:
    green = np.array([[0.4, 0.2]])
    nir = np.array([[0.1, 0.6]])
    np.testing.assert_allclose(ndwi(green, nir), np.array([[0.6, -0.5]]), rtol=1e-12)


def test_indices_mask_nan_and_cloud() -> None:
    red = np.array([[np.nan, 0.2], [0.1, 0.3]])
    nir = np.array([[0.5, 0.6], [0.5, 0.7]])
    cloud_mask = np.array([[False, True], [False, False]])
    result = ndvi(red, nir, cloud_mask=cloud_mask)
    assert np.isnan(result[0, 0])
    assert np.isnan(result[0, 1])
    assert np.isfinite(result[1, 0])
    assert np.isfinite(result[1, 1])


def test_indices_reject_shape_mismatch() -> None:
    with pytest.raises(ValueError, match="same shape"):
        ndvi(np.array([0.1, 0.2]), np.array([0.3]))


def test_indices_reject_non_numeric_bands() -> None:
    with pytest.raises(TypeError, match="numeric"):
        ndwi(np.array(["a"]), np.array([0.2]))
