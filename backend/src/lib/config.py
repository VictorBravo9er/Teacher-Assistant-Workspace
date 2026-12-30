"""Didactiq Backend Configuration — Pydantic Settings Single Source of Truth."""

from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    """Typed runtime settings loaded from the repository root `.env`."""

    model_config = SettingsConfigDict(
        env_file=ROOT_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Server & Networking
    backend_port: int = 3001
    environment: str = "production"
    app_url: str = ""
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # PostgreSQL Database & LangGraph State Store
    postgres_uri: str = ""
    db_options: str = "-c%20search_path%3Dlanggraph"

    # LLM Gateway (OpenRouter)
    openrouter_api_key: str = ""
    openrouter_model: str = "google/gemini-2.5-flash"
    openrouter_http_referer: str = ""
    openrouter_title: str = "Didactiq"

    # Logging & Observability
    enable_file_logging: bool | None = None
    logs_dir: str = ""
    log_max_entries: int = 5000

    @property
    def cors_origins_list(self) -> list[str]:
        """Return parsed CORS origins stripped of whitespace and empty entries."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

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
