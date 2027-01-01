"""FastAPI application factory and ASGI entrypoint for MindfulStep AI service."""

from __future__ import annotations

import logging
import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.core.config import Settings, get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging
from app.schemas.common import ApiResponse
from app.services.gemini_service import GeminiService
from app.utils.request_id import (
    REQUEST_ID_HEADER,
    bind_request_id,
    reset_request_id,
    resolve_request_id,
)

OPENAPI_TAGS = [
    {
        "name": "System & Health",
        "description": "Liveness checks and non-sensitive runtime metadata for the AI microservice.",
    }
]


def create_app(settings: Settings | None = None) -> FastAPI:
    """Construct and configure the FastAPI application instance."""
    active_settings = settings or get_settings()
    logger = configure_logging(active_settings.log_level)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        logger.info(
            "Starting %s v%s (%s) on %s:%s",
            active_settings.app_name,
            active_settings.app_version,
            active_settings.app_env,
            active_settings.host,
            active_settings.port,
        )
        gemini = GeminiService(active_settings)
        app.state.gemini = gemini
        try:
            yield
        finally:
            await gemini.close()
            logger.info("Shutting down %s", active_settings.app_name)

    application = FastAPI(
        title="MindfulStep AI Service",
        version=active_settings.app_version,
        description=(
            "Independent Python FastAPI AI/ML microservice for MindfulStep AI. "
            "Database ownership and authentication stay in the Spring Boot backend."
        ),
        openapi_tags=OPENAPI_TAGS,
        docs_url="/docs" if active_settings.docs_enabled else None,
        redoc_url="/redoc" if active_settings.docs_enabled else None,
        openapi_url="/openapi.json" if active_settings.docs_enabled else None,
        responses={
            422: {"model": ApiResponse[dict[str, str]], "description": "Request validation error"},
            500: {"model": ApiResponse[None], "description": "Unexpected internal error"},
        },
        lifespan=lifespan,
    )
    application.state.settings = active_settings

    application.add_middleware(
        CORSMiddleware,
        allow_origins=active_settings.cors_origin_list,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Accept", "Content-Type", REQUEST_ID_HEADER],
        expose_headers=[REQUEST_ID_HEADER],
    )

    @application.middleware("http")
    async def correlate_requests(request: Request, call_next) -> Response:
        request_id = resolve_request_id(request.headers.get(REQUEST_ID_HEADER))
        request.state.request_id = request_id
        token = bind_request_id(request_id)
        started = time.perf_counter()
        try:
            response = await call_next(request)
        finally:
            reset_request_id(token)

        duration_ms = round((time.perf_counter() - started) * 1000, 2)
        response.headers[REQUEST_ID_HEADER] = request_id
        logger.info(
            "HTTP request completed",
            extra={
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status": response.status_code,
                "durationMs": duration_ms,
            },
        )
        return response

    register_exception_handlers(application)
    application.include_router(api_router)
    return application


app = create_app()


def run() -> None:
    """Start local Uvicorn server using configured host and port."""
    settings = get_settings()
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.app_env == "development",
        log_level=settings.log_level.lower(),
    )


if __name__ == "__main__":
    run()
