from uuid import uuid4

import numpy as np

from agrodigital.services.crop_prediction import CropPredictionService


class _DummySettings:
    model_dir = "/tmp/agrodigital-models"


class _DummyScalars:
    def __init__(self, items):
        self._items = items

    def all(self):
        return self._items


class _DummySession:
    def scalars(self, _stmt):
        return _DummyScalars([])


def test_crop_prediction_extract_and_predict_with_dummy_model():
    session = _DummySession()
    service = CropPredictionService(_DummySettings(), session)

    class Element:
        id = uuid4()
        property_id = uuid4()
        geometry = None
        metadata_ = {"soil_type": "Latossolo", "topography": "plano"}
        category = "talhao"

    features = service._extract_features(Element())
    vector = service._feature_vector(features)
    pred = float(service.model.predict(vector)[0])  # type: ignore[union-attr]

    assert np.isfinite(pred)
    assert pred >= 0
    assert features.years_of_data == 0


def test_crop_prediction_explanation_without_history():
    service = CropPredictionService.__new__(CropPredictionService)
    text = service._generate_explanation(2500.0, 0.0, [])
    assert "sem histórico suficiente" in text.lower()
