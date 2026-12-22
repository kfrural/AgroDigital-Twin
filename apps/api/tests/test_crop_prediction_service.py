from pathlib import Path
from uuid import uuid4

import numpy as np
import pytest

from agrodigital.services.crop_prediction import (
    MODEL_DISCLAIMER,
    CropPredictionService,
    ModelNotTrainedError,
)


class _DummySettings:
    def __init__(self, model_dir: str):
        self.model_dir = model_dir


class _DummyScalars:
    def __init__(self, items):
        self._items = items

    def all(self):
        return self._items


class _DummySession:
    def scalars(self, _stmt):
        return _DummyScalars([])


def test_crop_prediction_refuses_untrained_model(tmp_path: Path):
    service = CropPredictionService(_DummySettings(str(tmp_path)), _DummySession())
    assert service.model is None
    with pytest.raises(ModelNotTrainedError):
        service.predict_yield(uuid4())


def test_crop_prediction_train_persists_calibrated_metadata(tmp_path: Path):
    service = CropPredictionService(_DummySettings(str(tmp_path)), _DummySession())
    rng = np.random.default_rng(7)
    x_train = rng.random((30, len(service.feature_names)))
    y_train = 1200 + x_train[:, 0] * 2500 + rng.normal(0, 120, 30)
    x_val = rng.random((10, len(service.feature_names)))
    y_val = 1200 + x_val[:, 0] * 2500 + rng.normal(0, 120, 10)

    metrics = service.train(x_train, y_train, x_val, y_val, version="2.0")

    assert metrics["residual_std"] > 0
    assert (tmp_path / "crop_prediction_gbr.joblib").exists()
    assert service.model_metadata is not None
    assert service.model_metadata["version"] == "2.0"
    assert service.model_metadata["feature_names"] == service.feature_names
    assert service.model_metadata["residual_std"] == pytest.approx(metrics["residual_std"])

    reloaded = CropPredictionService(_DummySettings(str(tmp_path)), _DummySession())
    assert reloaded.model is not None
    assert reloaded.model_metadata is not None
    assert reloaded.model_metadata["version"] == "2.0"


def test_crop_prediction_extract_features_without_history(tmp_path: Path):
    service = CropPredictionService(_DummySettings(str(tmp_path)), _DummySession())

    class Element:
        id = uuid4()
        property_id = uuid4()
        geometry = None
        metadata_ = {"soil_type": "Latossolo", "topography": "plano"}
        category = "talhao"

    features = service._extract_features(Element())
    vector = service._feature_vector(features)

    assert vector.shape == (1, len(service.feature_names))
    assert features.years_of_data == 0


def test_crop_prediction_explanation_without_history():
    service = CropPredictionService.__new__(CropPredictionService)
    text = service._generate_explanation(2500.0, 0.0, [])
    assert "sem histórico suficiente" in text.lower()
    assert MODEL_DISCLAIMER
