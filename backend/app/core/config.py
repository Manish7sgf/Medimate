from __future__ import annotations

import secrets
from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables / .env."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # App
    APP_NAME: str = "Medimate AI"
    APP_VERSION: str = "3.0.0"
    DEBUG: bool = False

    # Security
    SECRET_KEY: str = secrets.token_urlsafe(32)
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours

    # CORS (comma-separated origins in .env)
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,http://127.0.0.1:8000"

    # Database
    DATABASE_URL: str = "sqlite:///./data/medimate.db"

    # NVIDIA NIM API (OpenAI-compatible)
    NVIDIA_API_KEY: str = ""
    NVIDIA_BASE_URL: str = "https://integrate.api.nvidia.com/v1"
    NVIDIA_MODEL: str = "nvidia/nemotron-3.5-lightning-30b-a3b"
    NVIDIA_TIMEOUT_SECONDS: float = 60.0
    NVIDIA_MAX_RETRIES: int = 2
    NVIDIA_TEMPERATURE: float = 0.25
    NVIDIA_MAX_TOKENS: int = 1536

    # Uploads
    MAX_UPLOAD_MB: int = 5
    MAX_PDF_PAGES: int = 5

    # Frontend static build path (used in unified production / Docker deploys)
    FRONTEND_DIST_DIR: str = str(Path(__file__).resolve().parents[3] / "frontend" / "dist")

    @property
    def cors_origin_list(self) -> List[str]:
        origins = [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]
        return origins or ["http://localhost:5173"]

    @property
    def nvidia_configured(self) -> bool:
        return bool(self.NVIDIA_API_KEY and not self.NVIDIA_API_KEY.startswith("your_"))


@lru_cache
def get_settings() -> Settings:
    return Settings()
