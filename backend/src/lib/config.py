"""Didactiq Backend Configuration — Pydantic Settings Single Source of Truth."""

from __future__ import annotations

from pathlib import Path

from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    """Typed runtime settings loaded from the repository root `.env`."""

    model_config = SettingsConfigDict(
        env_file=ROOT_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    # Server & Networking
    backend_port: int = 3001
    environment: str = Field(
        default="production",
        validation_alias=AliasChoices(
            "ENVIRONMENT",
            "VERCEL_ENV",
            "VERCEL-ENV",
            "APP_ENV",
            "APP-ENV",
        ),
    )
    app_url: str = ""
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # PostgreSQL Database & LangGraph State Store
    postgres_uri: str = ""

    # LLM Gateway (Provider-agnostic OpenAI-compatible; falls back to legacy OPENROUTER_* vars)
    llm_base_url: str = ""
    llm_api_key: str = ""
    llm_model: str = ""
    llm_temperature: float = 0.7
    llm_timeout: float = 60.0
    llm_max_retries: int = 1
    llm_enable_thinking: bool | None = None
    llm_http_referer: str = ""
    llm_title: str = ""

    # Legacy OpenRouter aliases (kept for backward compatibility)
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    openrouter_api_key: str = ""
    openrouter_model: str = "google/gemini-2.5-flash"
    openrouter_http_referer: str = ""
    openrouter_title: str = "Didactiq"

    # Logging & Observability
    enable_file_logging: bool | None = None
    logs_dir: str = ""
    log_max_entries: int = 5000

    @property
    def resolved_llm_base_url(self) -> str:
        """Resolve OpenAI-compatible LLM API base URL without trailing slash."""
        return (self.llm_base_url or self.openrouter_base_url).rstrip("/")

    @property
    def resolved_llm_api_key(self) -> str:
        """Resolve LLM API key (`LLM_API_KEY` with `OPENROUTER_API_KEY` fallback)."""
        return self.llm_api_key or self.openrouter_api_key

    @property
    def resolved_llm_model(self) -> str:
        """Resolve LLM model ID (`LLM_MODEL` with `OPENROUTER_MODEL` fallback)."""
        return self.llm_model or self.openrouter_model

    @property
    def resolved_llm_http_referer(self) -> str:
        """Resolve optional attribution referer header for OpenRouter."""
        return self.llm_http_referer or self.openrouter_http_referer or self.app_url

    @property
    def resolved_llm_title(self) -> str:
        """Resolve optional attribution title header for OpenRouter."""
        return self.llm_title or self.openrouter_title

    @property
    def cors_origins_list(self) -> list[str]:
        """Return parsed CORS origins stripped of whitespace and empty entries."""
        return [
            origin.strip() for origin in self.cors_origins.split(",") if origin.strip()
        ]

    @property
    def file_logging_enabled(self) -> bool:
        """Resolve whether file logging is active."""
        if self.enable_file_logging is not None:
            return self.enable_file_logging
        return self.environment.lower() != "production"

    @property
    def resolved_logs_dir(self) -> Path:
        """Resolve logs directory, defaulting to `<repo-root>/logs`."""
        return Path(self.logs_dir) if self.logs_dir else (ROOT_DIR / "logs")


settings = Settings()
