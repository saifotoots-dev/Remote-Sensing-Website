"""Prepare the colour-styled event raster for Leaflet's Web Mercator map."""

from functools import lru_cache
from io import BytesIO


@lru_cache(maxsize=16)
def scene_preview(tiff):
    from PIL import Image
    import numpy as np
    from rasterio.enums import Resampling
    from rasterio.io import MemoryFile
    from rasterio.transform import from_bounds
    from rasterio.vrt import WarpedVRT
    from rasterio.warp import transform_bounds

    with MemoryFile(tiff) as memory, memory.open() as source:
        bounds = transform_bounds(source.crs, "EPSG:3857", *source.bounds)
        # Keep colours and the existing no-data mask when aligning to the map.
        with WarpedVRT(source, crs="EPSG:3857", width=source.width, height=source.height,
                       transform=from_bounds(*bounds, source.width, source.height),
                       resampling=Resampling.nearest) as map_grid:
            rgb = np.moveaxis(map_grid.read(), 0, -1)
    rgba = np.empty((*rgb.shape[:2], 4), dtype=np.uint8)
    rgba[..., :3] = rgb
    rgba[..., 3] = np.any(rgb, axis=2) * 255
    output = BytesIO()
    Image.fromarray(rgba).save(output, format="WEBP", lossless=True, method=1)
    return output.getvalue()
