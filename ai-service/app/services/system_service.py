"""System health and service metadata builders."""

from __future__ import annotations

from app.core.config import Settings
from app.schemas.common import HealthData, InfoData


def build_health_data(settings: Settings) -> HealthData:
    """Return service liveness metadata without making external DB or AI calls."""
    return HealthData(
        application="MindfulStep AI",
        service="ai-service",
        status="UP",
        version=settings.app_version,
    )


def build_info_data(settings: Settings) -> InfoData:
    """Return public service metadata and sanitized Gemini placeholder flags."""
    return InfoData(
        serviceName=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env,
        apiVersion="v1",
        status="AVAILABLE",
        geminiConfigured=settings.gemini_configured,
        geminiEnabled=settings.gemini_enabled,
        geminiModel=settings.gemini_model,
    )
