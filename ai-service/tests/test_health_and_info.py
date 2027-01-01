"""Tests for /api/v1/health, /api/v1/info, request correlation, and CORS headers."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app

TEST_KEY = "synthetic-ai-service-key"
AUTH = {"X-AI-Service-Key": TEST_KEY}


def test_health_endpoint_returns_consistent_envelope_and_correlation_header() -> None:
    app = create_app(Settings(app_version="0.1.0", app_env="test", ai_service_api_key=TEST_KEY))
    with TestClient(app) as client:
        response = client.get("/api/v1/health", headers={**AUTH, "X-Request-ID": "req-health-01"})

    assert response.status_code == 200
    assert response.headers["X-Request-ID"] == "req-health-01"
    body = response.json()
    assert body["success"] is True
    assert body["message"] == "MindfulStep AI service is running"
    assert body["requestId"] == "req-health-01"
    assert "errorCode" not in body
    assert body["timestamp"].endswith("Z")
    assert body["data"] == {
        "application": "MindfulStep AI",
        "service": "ai-service",
        "status": "UP",
        "version": "0.1.0",
    }


def test_info_endpoint_exposes_metadata_without_leaking_credentials() -> None:
    settings = Settings(
        app_name="mindfulstep-ai-test",
        app_version="0.2.0",
        app_env="staging",
        ai_service_api_key=TEST_KEY,
        gemini_enabled=False,
        gemini_api_key="dummy-placeholder-secret-value",
    )
    app = create_app(settings)
    with TestClient(app) as client:
        response = client.get("/api/v1/info", headers=AUTH)

    assert response.status_code == 200
    assert "X-Request-ID" in response.headers
    body = response.json()
    assert body["success"] is True
    assert body["data"] == {
        "serviceName": "mindfulstep-ai-test",
        "version": "0.2.0",
        "environment": "staging",
        "apiVersion": "v1",
        "status": "AVAILABLE",
        "geminiConfigured": True,
        "geminiEnabled": False,
        "geminiModel": "gemini-3.5-flash-lite",
    }
    assert "dummy-placeholder-secret-value" not in response.text
    assert TEST_KEY not in response.text


def test_invalid_request_id_is_replaced_with_generated_uuid() -> None:
    app = create_app(Settings(app_env="test", ai_service_api_key=TEST_KEY))
    with TestClient(app) as client:
        response = client.get("/api/v1/health", headers={**AUTH, "X-Request-ID": "bad/header\nvalue"})

    assert response.status_code == 200
    returned_id = response.headers["X-Request-ID"]
    assert returned_id != "bad/header\nvalue"
    assert response.json()["requestId"] == returned_id


def test_cors_allows_configured_origin_and_rejects_untrusted_origin() -> None:
    app = create_app(Settings(app_env="test", cors_allowed_origins="http://localhost:8080"))
    with TestClient(app) as client:
        allowed = client.options(
            "/api/v1/health",
            headers={
                "Origin": "http://localhost:8080",
                "Access-Control-Request-Method": "GET",
            },
        )
        blocked = client.options(
            "/api/v1/health",
            headers={
                "Origin": "https://untrusted.example",
                "Access-Control-Request-Method": "GET",
            },
        )

    assert allowed.status_code == 200
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:8080"
    assert blocked.status_code == 400
    assert "access-control-allow-origin" not in blocked.headers


@pytest.mark.parametrize("path", ["/api/v1/health", "/api/v1/info"])
def test_service_endpoints_reject_missing_and_incorrect_keys(path: str) -> None:
    app = create_app(Settings(app_env="test", ai_service_api_key=TEST_KEY))
    with TestClient(app) as client:
        missing = client.get(path, headers={"X-Request-ID": "missing-key"})
        wrong = client.get(path, headers={"X-AI-Service-Key": "incorrect-test-key"})

    for response in (missing, wrong):
        assert response.status_code == 401
        assert response.json()["errorCode"] == "UNAUTHORIZED_SERVICE"
        assert response.json()["message"] == "Service authentication failed"
        assert response.json()["requestId"] == response.headers["X-Request-ID"]
        assert TEST_KEY not in response.text
    assert missing.json()["requestId"] == "missing-key"


def test_unconfigured_service_fails_closed() -> None:
    app = create_app(Settings(app_env="test", ai_service_api_key=""))
    with TestClient(app) as client:
        response = client.get("/api/v1/health", headers=AUTH)

    assert response.status_code == 503
    assert response.json()["errorCode"] == "AI_SERVICE_NOT_CONFIGURED"
