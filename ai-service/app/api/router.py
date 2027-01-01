"""Top-level API router aggregating versioned endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import require_ai_service_key
from app.api.v1 import career, chat, detox, health, info, timetable

api_router = APIRouter(prefix="/api/v1", dependencies=[Depends(require_ai_service_key)])
api_router.include_router(health.router, tags=["System & Health"])
api_router.include_router(info.router, tags=["System & Health"])
api_router.include_router(chat.router, tags=["Mochi Chat"])
api_router.include_router(career.router, tags=["Career Guidance"])
api_router.include_router(timetable.router, tags=["Timetable Scheduling"])
api_router.include_router(detox.router, tags=["Digital Wellness"])
