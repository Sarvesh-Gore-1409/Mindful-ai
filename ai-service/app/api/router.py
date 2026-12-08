"""Top-level API router aggregating versioned endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import require_ai_service_key
from app.api.v1 import health, info

api_router = APIRouter(prefix="/api/v1", dependencies=[Depends(require_ai_service_key)])
api_router.include_router(health.router, tags=["System & Health"])
api_router.include_router(info.router, tags=["System & Health"])
