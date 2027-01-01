"""FastAPI dependency helpers for settings access."""

from __future__ import annotations

from hmac import compare_digest
from typing import Annotated

from fastapi import Depends, Request, Security
from fastapi.security import APIKeyHeader

from app.core.config import Settings, get_settings
from app.core.exceptions import ServiceError

service_key_header = APIKeyHeader(name="X-AI-Service-Key", auto_error=False)


def get_app_settings(request: Request) -> Settings:
    """Return the Settings bound to app.state or fall back to cached env settings."""
    state_settings = getattr(request.app.state, "settings", None)
    if isinstance(state_settings, Settings):
        return state_settings
    return get_settings()


def require_ai_service_key(
    settings: Annotated[Settings, Depends(get_app_settings)],
    supplied_key: Annotated[str | None, Security(service_key_header)],
) -> None:
    """Authenticate internal calls without exposing configured credentials."""
    configured_key = settings.ai_service_api_key
    expected = configured_key.get_secret_value() if configured_key else ""
    if not expected.strip():
        raise ServiceError("AI_SERVICE_NOT_CONFIGURED", "Service authentication is unavailable", 503)
    if supplied_key is None or not compare_digest(supplied_key.encode(), expected.encode()):
        raise ServiceError("UNAUTHORIZED_SERVICE", "Service authentication failed", 401)
