"""Shared response envelope and system schemas aligned with MindfulStep API standards."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, Field

from app.utils.request_id import get_request_id

T = TypeVar("T")


def utc_now() -> datetime:
    """Return current UTC timestamp."""
    return datetime.now(timezone.utc)


class ApiResponse(BaseModel, Generic[T]):
    """Consistent JSON response envelope shared with the Spring Boot backend."""

    model_config = ConfigDict(populate_by_name=True)

    success: bool
    message: str
    data: T | None = None
    timestamp: datetime = Field(default_factory=utc_now)
    requestId: str = Field(default_factory=get_request_id)
    errorCode: str | None = None


class HealthData(BaseModel):
    """Health status payload returned by GET /api/v1/health."""

    application: str = "MindfulStep AI"
    service: str = "ai-service"
    status: Literal["UP"] = "UP"
    version: str


class InfoData(BaseModel):
    """Service metadata returned by GET /api/v1/info."""

    serviceName: str
    version: str
    environment: str
    apiVersion: str = "v1"
    status: Literal["AVAILABLE"] = "AVAILABLE"
    geminiConfigured: bool
    geminiEnabled: bool
    geminiModel: str


def ok_response(message: str, data: T, request_id: str | None = None) -> ApiResponse[T]:
    """Build a standardized success response envelope."""
    return ApiResponse(
        success=True,
        message=message,
        data=data,
        timestamp=utc_now(),
        requestId=request_id or get_request_id(),
        errorCode=None,
    )


def error_response(
    error_code: str,
    message: str,
    data: T | None = None,
    request_id: str | None = None,
) -> ApiResponse[T]:
    """Build a standardized failure response envelope."""
    return ApiResponse(
        success=False,
        message=message,
        data=data,
        timestamp=utc_now(),
        requestId=request_id or get_request_id(),
        errorCode=error_code,
    )
