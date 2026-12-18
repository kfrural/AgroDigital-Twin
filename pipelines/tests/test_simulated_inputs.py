import csv
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

HAS_DEPS = all(
    importlib.util.find_spec(name) is not None
    for name in ("numpy", "rasterio", "shapely")
)

PROPERTY_ID = "33333333-3333-4333-8333-333333333333"
SOURCE_ID = "44444444-4444-4444-8444-444444444444"
ELEMENT_IDS = [
    "66666666-6666-4666-8666-666666666661",
    "66666666-6666-4666-8666-666666666662",
]


@unittest.skipUnless(HAS_DEPS, "dependencias de rasterio nao instaladas nesta venv")
class SimulatedInputsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        import numpy as np
        import rasterio
        from shapely.geometry import shape

        cls.np = np
        cls.rasterio = rasterio
        cls.shape = staticmethod(shape)
        root = Path(__file__).resolve().parents[1]
        spec = importlib.util.spec_from_file_location(
            "create_simulated_inputs",
            root / "scripts" / "create_simulated_inputs.py",
        )
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        cls.create_simulated_inputs = staticmethod(module.create_simulated_inputs)

    def setUp(self) -> None:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.output = Path(temp.name)

    def test_ids_are_deterministic_uuids(self) -> None:
        self.create_simulated_inputs(self.output)
        property_payload = json.loads((self.output / "property.geojson").read_text())
        plots_payload = json.loads((self.output / "plots.geojson").read_text())
        property_properties = property_payload["properties"]
        self.assertEqual(property_properties["property_id"], PROPERTY_ID)
        self.assertEqual(property_properties["source_id"], SOURCE_ID)
        self.assertEqual(property_properties["observed_at"], "2026-01-01")
        self.assertEqual(
            [
                feature["properties"]["property_id"]
                for feature in plots_payload["features"]
            ],
            [PROPERTY_ID, PROPERTY_ID],
        )
        self.assertEqual(
            [feature["properties"]["element_id"] for feature in plots_payload["features"]],
            ELEMENT_IDS,
        )
        self.assertTrue(
            all(
                feature["properties"]["source_id"] == SOURCE_ID
                for feature in plots_payload["features"]
            )
        )

    def test_rasters_share_shape_transform_and_crs(self) -> None:
        self.create_simulated_inputs(self.output)
        sentinel = self.output / "sentinel"
        names = [
            "property_B04.tif",
            "property_B08.tif",
            "property_B03.tif",
            "cloud_mask.tif",
        ]
        profiles = []
        for name in names:
            with self.rasterio.open(sentinel / name) as source:
                profiles.append(
                    {
                        "count": source.count,
                        "shape": source.shape,
                        "crs": source.crs,
                        "transform": source.transform,
                        "source": source.tags()["source"],
                    }
                )
        self.assertTrue(all(item == profiles[0] for item in profiles))
        self.assertEqual(profiles[0]["count"], 1)
        self.assertEqual(profiles[0]["shape"], (20, 20))
        self.assertEqual(str(profiles[0]["crs"]), "EPSG:4326")
        self.assertEqual(profiles[0]["source"], "simulado")

    def test_plots_are_inside_property_and_raster_bounds(self) -> None:
        self.create_simulated_inputs(self.output)
        property_payload = json.loads((self.output / "property.geojson").read_text())
        plots_payload = json.loads((self.output / "plots.geojson").read_text())
        property_geometry = self.shape(property_payload["geometry"])
        with self.rasterio.open(self.output / "sentinel" / "property_B04.tif") as source:
            raster_bounds = source.bounds
        for feature in plots_payload["features"]:
            plot = self.shape(feature["geometry"])
            self.assertTrue(property_geometry.covers(plot))
            self.assertTrue(
                raster_bounds[0] <= plot.bounds[0] <= plot.bounds[2] <= raster_bounds[2]
            )
            self.assertTrue(
                raster_bounds[1] <= plot.bounds[1] <= plot.bounds[3] <= raster_bounds[3]
            )

    def test_inmet_csv_contract(self) -> None:
        self.create_simulated_inputs(self.output)
        path = self.output / "climate" / "inmet.csv"
        with path.open(newline="", encoding="utf-8") as handle:
            rows = list(csv.DictReader(handle, delimiter=";"))
        self.assertGreaterEqual(len(rows), 9)
        self.assertIn("data", rows[0])
        self.assertIn("precipitacao", rows[0])

    def test_generator_is_deterministic(self) -> None:
        first = self.output / "first"
        second = self.output / "second"
        self.create_simulated_inputs(first)
        self.create_simulated_inputs(second)
        for relative in (
            "property.geojson",
            "plots.geojson",
            "climate/inmet.csv",
        ):
            self.assertEqual(
                (first / relative).read_bytes(),
                (second / relative).read_bytes(),
            )
        first_catalog = json.loads((first / "sentinel" / "catalog.json").read_text())
        second_catalog = json.loads((second / "sentinel" / "catalog.json").read_text())
        self.assertEqual(first_catalog["source"], second_catalog["source"])
        self.assertEqual(first_catalog["observed_at"], second_catalog["observed_at"])
        self.assertEqual(
            {key: Path(value).name for key, value in first_catalog["bands"].items()},
            {key: Path(value).name for key, value in second_catalog["bands"].items()},
        )
        for name in (
            "B04.tif",
            "property_B04.tif",
            "property_B08.tif",
            "property_B03.tif",
            "cloud_mask.tif",
        ):
            with (
                self.rasterio.open(first / "sentinel" / name) as left,
                self.rasterio.open(second / "sentinel" / name) as right,
            ):
                self.np.testing.assert_array_equal(left.read(), right.read())


if __name__ == "__main__":
    unittest.main()
