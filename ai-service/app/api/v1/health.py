"""Health endpoint for MindfulStep AI service."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import get_app_settings
from app.core.config import Settings
from app.schemas.common import ApiResponse, HealthData, ok_response
from app.services.system_service import build_health_data

router = APIRouter()


@router.get(
    "/health",
    response_model=ApiResponse[HealthData],
    response_model_exclude_none=True,
    summary="AI service health status",
    description="Returns service liveness and version metadata without connecting to MySQL or external AI APIs.",
)
def read_health(settings: Settings = Depends(get_app_settings)) -> ApiResponse[HealthData]:
    """Handle GET /api/v1/health."""
    return ok_response("MindfulStep AI service is running", build_health_data(settings))
