"""Verify internal structured career assistance without sending a provider request."""

import json
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.services.gemini_service import GeminiService

HEADER = {"X-AI-Service-Key": "career-fixture-key"}
PATH = "/api/v1/career/personalize"
REQUEST = {
    "task": "recommend",
    "experience": "genX",
    "education": "diploma",
    "subjects": ["business"],
    "interests": ["analysis"],
    "skills": ["Planning"],
    "aspiration": "data",
    "weeklyMinutes": 60,
    "method": "practice",
    "choices": [
        {"id": "data", "title": "Data analytics", "skills": ["Statistics"]},
        {"id": "projects", "title": "Project coordination", "skills": ["Planning"]},
    ],
    "concepts": [],
}


def run(payload, reply, headers=HEADER):
    settings = Settings(app_env="test", ai_service_api_key=HEADER["X-AI-Service-Key"])
    method = AsyncMock(return_value=SimpleNamespace(text=json.dumps(reply)))
    app = create_app(settings)
    with TestClient(app) as client:
        app.state.gemini = GeminiService(settings, SimpleNamespace(models=SimpleNamespace(generate_content=method)))
        return client.post(PATH, headers=headers, json=payload), method


def test_provider_may_rank_only_the_shortlist():
    reply = {"careerIds": ["projects", "data"], "emphasis": "balanced"}
    response, call = run(REQUEST, reply)
    assert response.json()["data"] == reply
    assert json.loads(call.await_args.kwargs["contents"]) == REQUEST
    assert run(REQUEST, reply, {})[0].status_code == 401
    assert run({**REQUEST, "accountEmail": "test@example.test"}, reply)[0].status_code == 422


@pytest.mark.parametrize("ids", [["data"], ["data", "data"], ["design", "data"]])
def test_invalid_provider_shortlists_are_rejected(ids):
    response, _ = run(REQUEST, {"careerIds": ids, "emphasis": "balanced"})
    assert response.status_code == 502
    assert response.json()["errorCode"] == "GEMINI_INVALID_RESPONSE"


def test_roadmap_uses_only_a_pacing_suggestion():
    request = {**REQUEST, "task": "roadmap", "choices": REQUEST["choices"][:1],
               "concepts": ["Data cleaning", "Descriptive statistics"]}
    response, _ = run(request, {"careerIds": [], "emphasis": "short-sessions"})
    assert response.json()["data"] == {"careerIds": [], "emphasis": "short-sessions"}
    assert run(request, {"careerIds": [], "emphasis": "new-credential"})[0].status_code == 502
