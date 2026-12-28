from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings


class Base(DeclarativeBase):
    pass


def normalize_database_url(raw_url: str) -> str:
    """
    Normalize Postgres/Neon URLs to use psycopg v3 driver and handle local SQLite paths.
    Neon typically provides: postgresql://user:pass@ep-xxx.neon.tech/neondb?sslmode=require
    """
    url = raw_url.strip()
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    if url.startswith("sqlite:///") and not url.endswith(":memory:"):
        db_path = Path(url.replace("sqlite:///", "", 1))
        if not db_path.is_absolute():
            db_path = Path(__file__).resolve().parents[2] / db_path
        db_path.parent.mkdir(parents=True, exist_ok=True)
        return f"sqlite:///{db_path.as_posix()}"
    return url


def _build_engine():
    settings = get_settings()
    db_url = normalize_database_url(settings.DATABASE_URL)

    engine_kwargs: Dict[str, Any] = {"future": True}
    if db_url.startswith("sqlite"):
        engine_kwargs["connect_args"] = {"check_same_thread": False}
        if db_url.endswith(":memory:"):
            engine_kwargs["poolclass"] = StaticPool
    else:
        # Optimized pooling for serverless PostgreSQL (e.g., Neon)
        engine_kwargs.update(
            {
                "pool_pre_ping": True,   # Recover cleanly after Neon scale-to-zero wakeups
                "pool_recycle": 300,     # Recycle idle connections every 5 min
                "pool_size": 5,
                "max_overflow": 10,
            }
        )

    return create_engine(db_url, **engine_kwargs)


engine = _build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


def init_db() -> None:
    from app.db import models  # noqa: F401

    Base.metadata.create_all(bind=engine)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
