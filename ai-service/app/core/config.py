"""Centralized Pydantic Settings configuration for the AI service."""

from __future__ import annotations

from functools import lru_cache
from typing import Literal
from urllib.parse import urlparse

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Validated runtime settings loaded from environment variables and optional .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = Field(default="mindfulstep-ai-service", min_length=1, max_length=100)
    app_version: str = Field(default="0.1.0", min_length=1, max_length=32)
    app_env: Literal["development", "test", "staging", "production"] = "development"
    host: str = Field(default="127.0.0.1", min_length=1)
    port: int = Field(default=8000, ge=1, le=65535)
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"

    ai_service_api_key: SecretStr | None = None
    backend_base_url: str = "http://localhost:8080"
    cors_allowed_origins: str = "http://localhost:8080"

    # Gemini access is enabled explicitly when a server-side key is configured.
    gemini_enabled: bool = False
    gemini_model: str = Field(default="gemini-3.5-flash-lite", min_length=1, max_length=100)
    gemini_api_key: SecretStr | None = None
    gemini_timeout_seconds: float = Field(default=12.0, ge=10.0, le=120.0)

    gemini_max_output_tokens: int = Field(default=512, ge=128, le=2048)

    model_artifacts_dir: str = Field(default="./models", min_length=1)

    @field_validator("backend_base_url")
    @classmethod
    def validate_backend_url(cls, value: str) -> str:
        """Ensure internal backend URL is HTTP(S) without embedded credentials."""
        trimmed = value.strip().rstrip("/")
        parsed = urlparse(trimmed)
        if parsed.scheme not in {"http", "https"} or not parsed.netloc:
            raise ValueError("BACKEND_BASE_URL must be a valid http or https URL")
        if parsed.username or parsed.password:
            raise ValueError("BACKEND_BASE_URL must not contain embedded credentials")
        return trimmed

    @field_validator("cors_allowed_origins")
    @classmethod
    def validate_cors_origins(cls, value: str) -> str:
        """Validate comma-separated CORS origins and disallow credentialed URLs."""
        origins = [origin.strip() for origin in value.split(",") if origin.strip()]
        if not origins:
            raise ValueError("CORS_ALLOWED_ORIGINS must contain at least one origin")
        for origin in origins:
            parsed = urlparse(origin)
            if parsed.scheme not in {"http", "https"} or not parsed.netloc:
                raise ValueError(f"Invalid CORS origin: {origin}")
            if parsed.username or parsed.password:
                raise ValueError("CORS origins must not contain embedded credentials")
        return ",".join(origins)

    @property
    def cors_origin_list(self) -> list[str]:
        """Return parsed list of permitted CORS origins."""
        return [origin.strip() for origin in self.cors_allowed_origins.split(",") if origin.strip()]

    @property
    def gemini_configured(self) -> bool:
        """Return whether a non-empty Gemini API key has been supplied."""
        return bool(self.gemini_api_key and self.gemini_api_key.get_secret_value().strip())

    @property
    def docs_enabled(self) -> bool:
        """Expose interactive OpenAPI docs in non-production environments."""
        return self.app_env != "production"


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance loaded from environment."""
    return Settings()
