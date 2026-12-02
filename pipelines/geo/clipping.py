from __future__ import annotations

from pathlib import Path

import rasterio
from rasterio.mask import mask
from shapely.geometry import mapping
from shapely.geometry.base import BaseGeometry

from geo.validation import is_valid_polygon, validate_raster_metadata


def clip_raster_by_geometry(
    raster_path: str | Path,
    geometry: BaseGeometry,
    output_path: str | Path,
    *,
    geometry_crs: object = "EPSG:4326",
    all_touched: bool = False,
) -> str:
    if not is_valid_polygon(geometry):
        raise ValueError("Clipping geometry must be a valid polygon")
    destination = Path(output_path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    with rasterio.open(raster_path) as source:
        validate_raster_metadata(source.meta, expected_crs=geometry_crs)
        clipped, clipped_transform = mask(
            source,
            [mapping(geometry)],
            crop=True,
            all_touched=all_touched,
            filled=False,
        )
        profile = source.meta.copy()
        profile.update(
            driver="GTiff",
            height=clipped.shape[1],
            width=clipped.shape[2],
            count=clipped.shape[0],
            transform=clipped_transform,
        )
        with rasterio.open(destination, "w", **profile) as target:
            target.write(clipped)
    return str(destination)
