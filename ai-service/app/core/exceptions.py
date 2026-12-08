"""Centralized exceptions and FastAPI error handlers."""

from __future__ import annotations

import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.schemas.common import error_response
from app.utils.request_id import REQUEST_ID_HEADER, get_request_id, resolve_request_id

logger = logging.getLogger("mindfulstep.ai")


class ServiceError(Exception):
    """Structured domain or service exception returning sanitized JSON responses."""

    def __init__(
        self,
        error_code: str,
        message: str,
        status_code: int = 400,
        data: Any = None,
    ) -> None:
        super().__init__(message)
        self.error_code = error_code
        self.message = message
        self.status_code = status_code
        self.data = data


def _resolve_id(request: Request) -> str:
    state_id = getattr(request.state, "request_id", None)
    if isinstance(state_id, str) and state_id and state_id != "-":
        return state_id
    current = get_request_id()
    if current and current != "-":
        return current
    return resolve_request_id(request.headers.get(REQUEST_ID_HEADER))


def _json_error(
    request: Request,
    status_code: int,
    error_code: str,
    message: str,
    data: Any = None,
) -> JSONResponse:
    request_id = _resolve_id(request)
    envelope = error_response(
        error_code=error_code,
        message=message,
        data=data,
        request_id=request_id,
    )
    return JSONResponse(
        status_code=status_code,
        content=envelope.model_dump(mode="json", exclude_none=True),
        headers={REQUEST_ID_HEADER: request_id},
    )


def register_exception_handlers(app: FastAPI) -> None:
    """Register uniform JSON handlers for validation, HTTP, service, and unhandled errors."""

    @app.exception_handler(ServiceError)
    async def handle_service_error(request: Request, exc: ServiceError) -> JSONResponse:
        return _json_error(request, exc.status_code, exc.error_code, exc.message, exc.data)

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        field_errors: dict[str, str] = {}
        for err in exc.errors():
            loc = ".".join(str(part) for part in err.get("loc", ()) if part != "body") or "request"
            field_errors.setdefault(loc, str(err.get("msg", "Invalid value")))
        return _json_error(
            request,
            422,
            "VALIDATION_FAILED",
            "Request validation failed",
            field_errors,
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_error(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        status_map = {
            400: ("BAD_REQUEST", "Invalid request"),
            404: ("NOT_FOUND", "Resource not found"),
            405: ("METHOD_NOT_ALLOWED", "HTTP method not supported"),
        }
        error_code, default_message = status_map.get(
            exc.status_code, ("HTTP_ERROR", "Request failed")
        )
        message = exc.detail if isinstance(exc.detail, str) and exc.status_code < 500 else default_message
        return _json_error(request, exc.status_code, error_code, message)

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled exception while processing %s", request.url.path, exc_info=exc)
        return _json_error(
            request,
            500,
            "INTERNAL_ERROR",
            "An unexpected internal error occurred.",
        )
