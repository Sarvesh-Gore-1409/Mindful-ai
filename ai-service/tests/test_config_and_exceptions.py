"""Tests for Pydantic Settings validation, structured logging, and exception handlers."""

from __future__ import annotations

import logging

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import Settings
from app.core.exceptions import ServiceError
from app.main import create_app


def test_settings_defaults_and_port_configuration() -> None:
    settings = Settings(_env_file=None)
    assert settings.host == "127.0.0.1"
    assert settings.port == 8000
    assert settings.gemini_enabled is False
    assert settings.gemini_configured is False
    assert settings.gemini_timeout_seconds == 12.0
    assert settings.cors_origin_list == ["http://localhost:8080"]


def test_gemini_deadline_must_meet_the_provider_minimum() -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None, gemini_timeout_seconds=8.0)


def test_settings_rejects_invalid_port_backend_url_or_embedded_credentials() -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None, port=70000)

    with pytest.raises(ValidationError):
        Settings(_env_file=None, backend_base_url="ftp://localhost:8080")

    with pytest.raises(ValidationError):
        Settings(_env_file=None, backend_base_url="http://user:pass@localhost:8080")

    with pytest.raises(ValidationError):
        Settings(_env_file=None, cors_allowed_origins="http://user:pass@localhost:8080")


def test_http_404_and_405_return_standardized_api_response() -> None:
    app = create_app(Settings(app_env="test"))
    with TestClient(app) as client:
        missing = client.get("/api/v1/does-not-exist", headers={"X-Request-ID": "nf-1"})
        wrong_method = client.post("/api/v1/health", headers={"X-Request-ID": "ma-1"})

    assert missing.status_code == 404
    assert missing.headers["X-Request-ID"] == "nf-1"
    assert missing.json()["success"] is False
    assert missing.json()["errorCode"] == "NOT_FOUND"
    assert missing.json()["requestId"] == "nf-1"

    assert wrong_method.status_code == 405
    assert wrong_method.headers["X-Request-ID"] == "ma-1"
    assert wrong_method.json()["errorCode"] == "METHOD_NOT_ALLOWED"


def test_service_error_and_unhandled_exceptions_are_sanitized(caplog: pytest.LogCaptureFixture) -> None:
    app = create_app(Settings(app_env="test"))

    @app.get("/api/v1/_test-service-error")
    def trigger_service_error() -> None:
        raise ServiceError("MODEL_UNAVAILABLE", "Model artifact is not loaded yet", status_code=503)

    @app.get("/api/v1/_test-unexpected-error")
    def trigger_unexpected() -> None:
        raise RuntimeError("sensitive internal trace details")

    caplog.set_level(logging.INFO, logger="mindfulstep.ai")
    with TestClient(app, raise_server_exceptions=False) as client:
        service_resp = client.get("/api/v1/_test-service-error", headers={"X-Request-ID": "svc-err"})
        boom_resp = client.get("/api/v1/_test-unexpected-error")

    assert service_resp.status_code == 503
    assert service_resp.json()["errorCode"] == "MODEL_UNAVAILABLE"
    assert service_resp.json()["message"] == "Model artifact is not loaded yet"

    assert boom_resp.status_code == 500
    assert boom_resp.json()["success"] is False
    assert boom_resp.json()["errorCode"] == "INTERNAL_ERROR"
    assert "sensitive internal trace details" not in boom_resp.text
    assert boom_resp.json()["requestId"] == boom_resp.headers["X-Request-ID"]
