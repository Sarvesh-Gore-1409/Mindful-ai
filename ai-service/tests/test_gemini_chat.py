"""Local provider simulations for Mochi's Gemini contract."""

from types import SimpleNamespace
from unittest.mock import AsyncMock
import json

import httpx2
import pytest
from fastapi.testclient import TestClient
from google.genai import errors

from app.core.config import Settings
from app.main import create_app
from app.schemas.chat import ChatRequest
from app.services.gemini_service import GeminiService, SYSTEM_PROMPT, build_contents

KEY = {"X-AI-Service-Key": "synthetic-server-key"}
PAYLOAD = {
    "message": "Make a plan for my evening.",
    "history": [
        {"role": "user", "text": "I am learning Java. password: secret-value"},
        {"role": "mochi", "text": "Try short study blocks."},
        {"role": "user", "text": "Browser history: https://private.example/path"},
    ],
    "profile": {"preferredName": "Avery", "experience": "genZ", "completedMilestones": 2,
                "browserActivity": {"activeMinutes": 55, "productiveMinutes": 30,
                                    "recreationalMinutes": 25, "educationalMinutes": 20}},
}


def test_filter_pasted_private_fields_from_all_provider_turns() -> None:
    request = ChatRequest.model_validate({
        "message": 'Explain Java\n{"password":"marker"}\nDB_PASSWORD=marker\nAuthorization: Basic marker',
        "history": [{"role": "user", "text": '{"browser_history":["marker"]}'},
                    {"role": "mochi", "text": 'GEMINI_API_KEY=marker'}],
        "profile": {"experience": "genZ", "careerGoal": "refresh_token=marker",
                    "interests": ["SMTP_PASSWORD=marker", "password security"]},
    })
    sent = " ".join(turn.parts[0].text for turn in build_contents(request))
    assert "marker" not in sent
    assert "Explain Java" in sent and "password security" in sent
    assert "browsing history removed" in sent


def test_auth_validation_and_missing_provider_key() -> None:
    app = create_app(Settings(app_env="test", ai_service_api_key=KEY["X-AI-Service-Key"], gemini_api_key=""))
    with TestClient(app) as client:
        assert client.post("/api/v1/chat/generate", json=PAYLOAD).status_code == 401
        assert client.post("/api/v1/chat/generate", headers=KEY,
                           json={**PAYLOAD, "history": PAYLOAD["history"] * 3}).status_code == 422
        response = client.post("/api/v1/chat/generate", headers=KEY, json=PAYLOAD)
    assert response.status_code == 503
    assert response.json()["errorCode"] == "GEMINI_UNAVAILABLE"


def test_structured_reply_personalization_and_redaction() -> None:
    settings = Settings(app_env="test", ai_service_api_key=KEY["X-AI-Service-Key"])
    method = AsyncMock(return_value=SimpleNamespace(
        text='{"text":"Avery, try one short Java block.","intent":"timetable","actions":["draft-timetable"],"pose":"encouraging"}',
        usage_metadata=SimpleNamespace(prompt_token_count=102, candidates_token_count=22, total_token_count=124),
    ))
    app = create_app(settings)
    synthetic_auth_key = "AQ." + "x" * 49 + "-"
    with TestClient(app) as client:
        app.state.gemini = GeminiService(settings, SimpleNamespace(models=SimpleNamespace(generate_content=method)))
        request = {**PAYLOAD, "message": PAYLOAD["message"] + " " + synthetic_auth_key}
        response = client.post("/api/v1/chat/generate", headers=KEY, json=request)

    assert response.status_code == 200
    result = response.json()["data"]
    assert result["id"]
    assert result["at"].endswith("Z")
    assert result["actions"] == ["draft-timetable"]
    assert result["pose"] == "encouraging"
    assert result["usage"] == {"inputTokens": 102, "outputTokens": 22, "totalTokens": 124}
    call = method.await_args.kwargs
    assert call["config"].system_instruction == SYSTEM_PROMPT
    assert [turn.role for turn in call["contents"]] == ["user", "model", "user", "user"]
    context = " ".join(turn.parts[0].text for turn in call["contents"])
    assert all(text in context for text in ["Java", "Avery", "completedMilestones", "activeMinutes", "55",
                                            "browsing history removed"])
    assert "secret-value" not in context
    assert "private.example" not in context
    assert synthetic_auth_key not in context


def test_bounded_progress_context_omits_unmeasured_browser_activity() -> None:
    settings = Settings(app_env="test", ai_service_api_key=KEY["X-AI-Service-Key"])
    method = AsyncMock(return_value=SimpleNamespace(
        text='{"text":"You focused for 45 minutes. Try one short block tomorrow.","intent":"progress","actions":["plan-focus"],"pose":"encouraging"}',
        usage_metadata=None,
    ))
    profile = {"experience": "genZ", "progress": {
        "focusMinutes": 45, "learningMinutes": 30, "completedTasks": 3, "plannedTasks": 4,
        "roadmapCompleted": 1, "roadmapTotal": 4, "focusScore": 68,
    }}
    app = create_app(settings)
    with TestClient(app) as client:
        app.state.gemini = GeminiService(settings, SimpleNamespace(models=SimpleNamespace(generate_content=method)))
        request = {"message": "How am I doing?", "profile": profile}
        result = client.post("/api/v1/chat/generate", headers=KEY, json=request)
        profile["progress"]["domain"] = "private.example"
        invalid = client.post("/api/v1/chat/generate", headers=KEY, json=request)
    assert result.status_code == 200
    assert invalid.status_code == 422
    assert method.await_count == 1
    contents = method.await_args.kwargs["contents"]
    sent = json.loads(contents[-1].parts[0].text)["profile_context"]
    assert sent["progress"]["focusMinutes"] == 45
    assert "recreationalMinutes" not in sent["progress"]
    assert "browserActivity" not in sent


@pytest.mark.parametrize(("provider_error", "code", "status"), [
    (errors.ClientError(429, {"error": {"message": "private provider detail"}}), "GEMINI_QUOTA", 429),
    (httpx2.ReadTimeout("private provider detail"), "GEMINI_TIMEOUT", 504),
    (None, "GEMINI_INVALID_RESPONSE", 502),
])
def test_provider_errors_are_safe(provider_error, code, status) -> None:
    settings = Settings(app_env="test", ai_service_api_key=KEY["X-AI-Service-Key"])
    method = AsyncMock(side_effect=provider_error,
                       return_value=SimpleNamespace(text='{"text":"invalid"}', usage_metadata=None))
    app = create_app(settings)
    with TestClient(app) as client:
        app.state.gemini = GeminiService(settings, SimpleNamespace(models=SimpleNamespace(generate_content=method)))
        response = client.post("/api/v1/chat/generate", headers=KEY, json=PAYLOAD)
    assert response.status_code == status
    assert response.json()["errorCode"] == code
    assert "private provider detail" not in response.text
