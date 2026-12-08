"""Request correlation ID validation and context management."""

from __future__ import annotations

import re
import uuid
from contextvars import ContextVar

REQUEST_ID_HEADER = "X-Request-ID"
REQUEST_ID_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")

_request_id_ctx: ContextVar[str] = ContextVar("request_id", default="-")


def resolve_request_id(candidate: str | None) -> str:
    """Return a validated caller request ID or generate a fresh UUIDv4."""
    if candidate:
        trimmed = candidate.strip()
        if REQUEST_ID_PATTERN.match(trimmed):
            return trimmed
    return str(uuid.uuid4())


def get_request_id() -> str:
    """Return the active request ID from contextvars."""
    return _request_id_ctx.get()


def bind_request_id(request_id: str):
    """Bind a request ID for the current execution context and return its token."""
    return _request_id_ctx.set(request_id)


def reset_request_id(token) -> None:
    """Restore the previous request ID contextvar state."""
    _request_id_ctx.reset(token)
