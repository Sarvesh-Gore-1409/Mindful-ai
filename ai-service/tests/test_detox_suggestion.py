"""Keep detox suggestions internal and limited to aggregate context."""

import json
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.services.gemini_service import GeminiService

KEY = "detox-fixture-key"
HEADER = {"X-AI-Service-Key": KEY}
PATH = "/api/v1/detox/suggest"
REQUEST = {
    "baselineMinutes": 85,
    "observedDays": 6,
    "week": 2,
    "targetMinutes": 70,
    "learningCompletions": 3,
    "distractionHours": ["18:00"],
}


@pytest.fixture
def client_and_model():
    settings = Settings(app_env="test", ai_service_api_key=KEY, gemini_enabled=False)
    method = AsyncMock()
    app = create_app(settings)
    with TestClient(app) as client:
        app.state.gemini = GeminiService(settings, SimpleNamespace(models=SimpleNamespace(generate_content=method)))
        yield client, method


def test_detox_uses_only_approved_aggregate_fields(client_and_model):
    client, method = client_and_model
    advice = {"suggestion": "At 18:00, try a five-minute walk before opening your usual apps."}
    method.return_value = SimpleNamespace(text=json.dumps(advice))
    response = client.post(PATH, headers=HEADER, json=REQUEST)
    assert response.status_code == 200
    assert response.json()["data"] == advice
    assert json.loads(method.await_args.kwargs["contents"]) == REQUEST


def test_detox_rejects_unauthorized_or_nonaggregate_input(client_and_model):
    client, method = client_and_model
    assert client.post(PATH, json=REQUEST).status_code == 401
    assert client.post(PATH, headers=HEADER, json={**REQUEST, "domains": ["example.com"]}).status_code == 422
    assert client.post(PATH, headers=HEADER, json={**REQUEST, "distractionHours": ["24:00"]}).status_code == 422
    method.assert_not_awaited()


@pytest.mark.parametrize("advice", ["  ", "x" * 241, "Try this: https://example.com"])
def test_detox_rejects_unusable_model_output(client_and_model, advice):
    client, method = client_and_model
    method.return_value = SimpleNamespace(text=json.dumps({"suggestion": advice}))
    response = client.post(PATH, headers=HEADER, json=REQUEST)
    assert response.status_code == 502
    assert response.json()["errorCode"] == "GEMINI_INVALID_RESPONSE"


def test_detox_returns_unavailable_when_gemini_is_disabled():
    settings = Settings(app_env="test", ai_service_api_key=KEY, gemini_enabled=False)
    with TestClient(create_app(settings)) as client:
        response = client.post(PATH, headers=HEADER, json=REQUEST)
    assert response.status_code == 503
    assert response.json()["errorCode"] == "GEMINI_UNAVAILABLE"
