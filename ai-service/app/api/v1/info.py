"""Service information endpoint for MindfulStep AI service."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import get_app_settings
from app.core.config import Settings
from app.schemas.common import ApiResponse, InfoData, ok_response
from app.services.system_service import build_info_data

router = APIRouter()


@router.get(
    "/info",
    response_model=ApiResponse[InfoData],
    response_model_exclude_none=True,
    summary="AI service information",
    description="Returns configured service name, version, environment, and sanitized integration status.",
)
def read_info(settings: Settings = Depends(get_app_settings)) -> ApiResponse[InfoData]:
    """Handle GET /api/v1/info."""
    return ok_response("AI service information retrieved", build_info_data(settings))
