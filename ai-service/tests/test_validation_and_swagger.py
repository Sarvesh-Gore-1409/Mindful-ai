"""Tests for request validation formatting, OpenAPI/Swagger docs, and ML package imports."""

from __future__ import annotations

import importlib

from fastapi import Query
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field

from app.core.config import Settings
from app.main import create_app


class _SamplePayload(BaseModel):
    minutes: int = Field(ge=1, le=1440)


def test_request_validation_errors_return_structured_envelope() -> None:
    app = create_app(Settings(app_env="test"))

    @app.post("/api/v1/_test-validate")
    def validate_sample(payload: _SamplePayload) -> dict[str, int]:
        return {"minutes": payload.minutes}

    @app.get("/api/v1/_test-query")
    def validate_query(limit: int = Query(ge=1, le=50)) -> dict[str, int]:
        return {"limit": limit}

    with TestClient(app) as client:
        bad_body = client.post(
            "/api/v1/_test-validate",
            json={"minutes": -5},
            headers={"X-Request-ID": "val-01"},
        )
        bad_query = client.get(
            "/api/v1/_test-query?limit=0",
            headers={"X-Request-ID": "val-02"},
        )

    assert bad_body.status_code == 422
    assert bad_body.headers["X-Request-ID"] == "val-01"
    body = bad_body.json()
    assert body["success"] is False
    assert body["errorCode"] == "VALIDATION_FAILED"
    assert body["requestId"] == "val-01"
    assert "minutes" in body["data"]

    assert bad_query.status_code == 422
    assert bad_query.headers["X-Request-ID"] == "val-02"
    assert bad_query.json()["errorCode"] == "VALIDATION_FAILED"
    assert "query.limit" in bad_query.json()["data"]


def test_swagger_and_openapi_endpoints_in_dev_and_disabled_in_prod() -> None:
    dev_app = create_app(Settings(app_env="development"))
    with TestClient(dev_app) as client:
        docs = client.get("/docs")
        schema = client.get("/openapi.json")

    assert docs.status_code == 200
    assert "SwaggerUIBundle" in docs.text
    assert schema.status_code == 200
    paths = schema.json()["paths"]
    assert "/api/v1/health" in paths
    assert "/api/v1/info" in paths

    prod_app = create_app(Settings(app_env="production"))
    with TestClient(prod_app) as prod_client:
        assert prod_client.get("/docs").status_code == 404
        assert prod_client.get("/openapi.json").status_code == 404


def test_core_ml_and_http_dependencies_import_cleanly() -> None:
    for module_name in (
        "fastapi",
        "uvicorn",
        "pydantic",
        "pydantic_settings",
        "httpx",
        "sklearn",
        "numpy",
        "pandas",
        "joblib",
        "pytest",
    ):
        assert importlib.import_module(module_name) is not None
