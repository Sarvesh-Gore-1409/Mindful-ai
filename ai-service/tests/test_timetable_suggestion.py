"""Verify internal timetable scheduling advisory contract."""

import json
from types import SimpleNamespace
from unittest.mock import AsyncMock

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.services.gemini_service import GeminiService

HEADER = {"X-AI-Service-Key": "timetable-fixture-key"}
PATH = "/api/v1/timetable/suggest"
REQUEST = {
    "experience": "genZ",
    "goal": "Software development",
    "careerTitle": "Software engineering",
    "conceptTitle": "Problem decomposition and functions",
    "requestedLearningMinutes": 60,
    "requestedRecreationMinutes": 45,
    "availableWeekdayMinutes": 240,
    "availableWeekendMinutes": 360,
    "currentPreferred": "evening",
    "candidatePeriods": ["afternoon", "evening"],
    "hasExam": False,
}


def run(payload, reply, headers=HEADER):
    settings = Settings(app_env="test", ai_service_api_key=HEADER["X-AI-Service-Key"])
    method = AsyncMock(return_value=SimpleNamespace(text=json.dumps(reply)))
    app = create_app(settings)
    with TestClient(app) as client:
        app.state.gemini = GeminiService(settings, SimpleNamespace(models=SimpleNamespace(generate_content=method)))
        return client.post(PATH, headers=headers, json=payload), method


def test_suggest_timetable_returns_valid_bounded_advice():
    reply = {
        "preferred": "afternoon",
        "explanation": "Use your afternoon window when focus is fresher before evening fatigue sets in.",
        "focusNote": "Finish one active function breakdown before checking messages.",
    }
    response, call = run(REQUEST, reply)
    assert response.status_code == 200
    assert response.json()["data"] == reply
    assert json.loads(call.await_args.kwargs["contents"])["careerTitle"] == "Software engineering"
    assert run(REQUEST, reply, {})[0].status_code == 401
    assert run({**REQUEST, "accountEmail": "user@example.test"}, reply)[0].status_code == 422


def test_suggest_timetable_rejects_disallowed_period():
    reply = {
        "preferred": "morning",
        "explanation": "Study in the morning.",
        "focusNote": "Do warm-up problems.",
    }
    response, _ = run(REQUEST, reply)
    assert response.status_code == 502
    assert response.json()["errorCode"] == "GEMINI_INVALID_RESPONSE"


def test_suggest_timetable_redacts_private_details():
    reply = {
        "preferred": "evening",
        "explanation": "Study after dinner and avoid browsing https://distract.example.com.",
        "focusNote": "Keep practicing functions daily.",
    }
    response, _ = run({**REQUEST, "goal": "Reach admin@example.com"}, reply)
    assert response.status_code == 200
    assert "distract.example.com" not in response.json()["data"]["explanation"]
    assert "[private detail removed]" in response.json()["data"]["explanation"]
