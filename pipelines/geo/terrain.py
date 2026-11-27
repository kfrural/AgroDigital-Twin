from __future__ import annotations

from pathlib import Path

import numpy as np
from numpy.typing import ArrayLike, NDArray

FloatArray = NDArray[np.float64]


def _as_dem(elevation: ArrayLike) -> FloatArray:
    dem = np.asarray(elevation, dtype=np.float64)
    if dem.ndim != 2:
        raise ValueError("elevation must be a two-dimensional array")
    if min(dem.shape) < 2:
        raise ValueError("elevation must be at least 2x2")
    return dem


def slope(
    elevation: ArrayLike,
    *,
    pixel_size_x: float,
    pixel_size_y: float,
    nodata: float | None = None,
) -> FloatArray:
    dem = _as_dem(elevation)
    if pixel_size_x <= 0 or pixel_size_y <= 0:
        raise ValueError("pixel sizes must be positive")
    valid = np.isfinite(dem)
    if nodata is not None:
        valid &= dem != nodata
    prepared = np.where(valid, dem, np.nan)
    dzdy, dzdx = np.gradient(prepared, pixel_size_y, pixel_size_x)
    result = np.degrees(np.arctan(np.hypot(dzdx, dzdy)))
    result[~valid] = np.nan
    return result


def flow_accumulation(
    elevation: ArrayLike,
    *,
    nodata: float | None = None,
) -> FloatArray:
    dem = _as_dem(elevation)
    valid = np.isfinite(dem)
    if nodata is not None:
        valid &= dem != nodata
    rows, columns = np.nonzero(valid)
    if rows.size == 0:
        return np.full(dem.shape, np.nan)
    values = dem[rows, columns]
    accumulation = np.ones(rows.size, dtype=np.float64)
    cell_index = -np.ones(dem.shape, dtype=np.int64)
    cell_index[rows, columns] = np.arange(rows.size)
    order = np.argsort(-values, kind="stable")
    diagonal = float(np.sqrt(2.0))
    neighbors = (
        (-1, -1, diagonal),
        (-1, 0, 1.0),
        (-1, 1, diagonal),
        (0, -1, 1.0),
        (0, 1, 1.0),
        (1, -1, diagonal),
        (1, 0, 1.0),
        (1, 1, diagonal),
    )
    for flat_index in order:
        row = rows[flat_index]
        column = columns[flat_index]
        best_target = -1
        best_gradient = 0.0
        for row_offset, column_offset, distance in neighbors:
            neighbor_row = row + row_offset
            neighbor_column = column + column_offset
            if not (
                0 <= neighbor_row < dem.shape[0]
                and 0 <= neighbor_column < dem.shape[1]
            ):
                continue
            if not valid[neighbor_row, neighbor_column]:
                continue
            target_index = cell_index[neighbor_row, neighbor_column]
            drop = values[flat_index] - values[target_index]
            if drop <= 0:
                continue
            gradient = drop / distance
            if gradient > best_gradient:
                best_gradient = gradient
                best_target = target_index
        if best_target >= 0:
            accumulation[best_target] += accumulation[flat_index]
    result = np.full(dem.shape, np.nan)
    result[rows, columns] = accumulation
    return result


def slope_raster(
    input_dem: str | Path,
    output_raster: str | Path,
    *,
    nodata: float | None = None,
) -> str:
    import rasterio

    destination = Path(output_raster)
    destination.parent.mkdir(parents=True, exist_ok=True)
    with rasterio.open(input_dem) as source:
        elevation = source.read(1)
        result = slope(
            elevation,
            pixel_size_x=source.res[0],
            pixel_size_y=source.res[1],
            nodata=source.nodata if nodata is None else nodata,
        )
        profile = source.profile.copy()
        profile.update(
            driver="GTiff",
            dtype="float32",
            count=1,
            nodata=np.nan,
        )
        with rasterio.open(destination, "w", **profile) as target:
            target.write(result.astype(np.float32), 1)
    return str(destination)


def flow_accumulation_raster(
    input_dem: str | Path,
    output_raster: str | Path,
    *,
    nodata: float | None = None,
) -> str:
    import rasterio

    destination = Path(output_raster)
    destination.parent.mkdir(parents=True, exist_ok=True)
    with rasterio.open(input_dem) as source:
        elevation = source.read(1)
        result = flow_accumulation(
            elevation,
            nodata=source.nodata if nodata is None else nodata,
        )
        profile = source.profile.copy()
        profile.update(
            driver="GTiff",
            dtype="float32",
            count=1,
            nodata=np.nan,
        )
        with rasterio.open(destination, "w", **profile) as target:
            target.write(result.astype(np.float32), 1)
    return str(destination)


def slope_whitebox(
    input_dem: str | Path,
    output_raster: str | Path,
    *,
    whitebox_directory: str | Path | None = None,
) -> str:
    from whitebox import WhiteboxTools

    destination = Path(output_raster)
    destination.parent.mkdir(parents=True, exist_ok=True)
    tool = WhiteboxTools()
    if whitebox_directory is not None:
        tool.set_whitebox_dir(str(whitebox_directory))
    tool.slope(str(input_dem), str(destination))
    return str(destination)


def flow_accumulation_whitebox(
    input_dem: str | Path,
    output_raster: str | Path,
    *,
    whitebox_directory: str | Path | None = None,
) -> str:
    from whitebox import WhiteboxTools

    destination = Path(output_raster)
    destination.parent.mkdir(parents=True, exist_ok=True)
    filled_dem = destination.with_name(f"{destination.stem}_filled.tif")
    flow_direction = destination.with_name(f"{destination.stem}_fdir.tif")
    streams = destination.with_name(f"{destination.stem}_streams.tif")
    tool = WhiteboxTools()
    if whitebox_directory is not None:
        tool.set_whitebox_dir(str(whitebox_directory))
    tool.flow_accumulation_full_workflow(
        str(input_dem),
        str(filled_dem),
        str(flow_direction),
        str(destination),
        str(streams),
    )
    return str(destination)


__all__ = [
    "flow_accumulation",
    "flow_accumulation_raster",
    "flow_accumulation_whitebox",
    "slope",
    "slope_raster",
    "slope_whitebox",
]
