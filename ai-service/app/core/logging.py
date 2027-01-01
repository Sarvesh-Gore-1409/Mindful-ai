"""Structured JSON logging configuration with request correlation."""

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone

from app.utils.request_id import get_request_id


class JsonLogFormatter(logging.Formatter):
    """Formats log records as single-line JSON without leaking secrets or headers."""

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, object] = {
            "timestamp": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            "level": record.levelname,
            "logger": record.name,
            "requestId": getattr(record, "request_id", None) or get_request_id(),
            "message": record.getMessage(),
        }
        for key in ("method", "path", "status", "durationMs", "usage"):
            value = getattr(record, key, None)
            if value is not None:
                payload[key] = value
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload, default=str)


def configure_logging(level: str = "INFO") -> logging.Logger:
    """Configure structured logging for the MindfulStep AI service without duplicate handlers."""
    numeric_level = getattr(logging, level.upper(), logging.INFO)
    logger = logging.getLogger("mindfulstep.ai")
    logger.setLevel(numeric_level)
    logger.propagate = False

    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(JsonLogFormatter())
        logger.addHandler(handler)
    else:
        for handler in logger.handlers:
            handler.setFormatter(JsonLogFormatter())
            handler.setLevel(numeric_level)

    return logger
