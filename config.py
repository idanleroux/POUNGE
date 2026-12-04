"""PONGUE configuration.

All settings are driven by environment variables with sensible defaults so the
game runs offline with SQLite out of the box. Supabase is disabled by default
and never makes network calls unless explicitly enabled.
"""
from __future__ import annotations

import os
import secrets
from typing import Final

basedir = os.path.abspath(os.path.dirname(__file__))


def _env_bool(name: str, default: bool = False) -> bool:
    raw = os.environ.get(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


class Config:
    """Base configuration."""

    SECRET_KEY: str = os.environ.get("SECRET_KEY") or secrets.token_hex(32)
    # Flask-SQLAlchemy
    SQLALCHEMY_DATABASE_URI: str = os.environ.get(
        "DATABASE_URL", f"sqlite:///{os.path.join(basedir, 'instance', 'pongue.db')}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS: bool = False
    SQLALCHEMY_ENGINE_OPTIONS: dict = {
        # SQLite needs check_same_thread=False because match sim threads touch the DB.
        "connect_args": {"check_same_thread": False},
        "pool_pre_ping": True,
    }

    # SocketIO / real-time transport
    SOCKETIO_ASYNC_MODE: str = "threading"  # pure Python, no eventlet/gevent
    SOCKETIO_PING_TIMEOUT: int = 20
    SOCKETIO_PING_INTERVAL: int = 5

    # Supabase scaffolding (disabled by default -> no network calls).
    SUPABASE_ENABLED: bool = _env_bool("SUPABASE_ENABLED", False)
    SUPABASE_URL: str = os.environ.get("SUPABASE_URL", "")
    SUPABASE_ANON_KEY: str = os.environ.get("SUPABASE_ANON_KEY", "")
    SUPABASE_SERVICE_ROLE_KEY: str = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    SUPABASE_JWT_SECRET: str = os.environ.get("SUPABASE_JWT_SECRET", "")

    # Simulation tuning (shared by the pure-Python sim).
    SIM_FIXED_HZ: int = 120
    SNAPSHOT_HZ: int = 40
    SIM_ARENA_W: int = 1280
    SIM_ARENA_H: int = 720
    RUN_NODES: int = 12
    RUN_START_HP: int = 5


class DevelopmentConfig(Config):
    DEBUG: bool = True


class TestingConfig(Config):
    TESTING: bool = True
    SQLALCHEMY_DATABASE_URI: str = os.environ.get(
        "DATABASE_URL", "sqlite:///:memory:"
    )
    WTF_CSRF_ENABLED: bool = False
    SUPABASE_ENABLED: bool = False


class ProductionConfig(Config):
    DEBUG: bool = False


config_by_name: dict[str, type[Config]] = {
    "dev": DevelopmentConfig,
    "development": DevelopmentConfig,
    "test": TestingConfig,
    "testing": TestingConfig,
    "prod": ProductionConfig,
    "production": ProductionConfig,
}


def get_config(name: str | None = None) -> type[Config]:
    name = (name or os.environ.get("FLASK_ENV", "dev")).lower()
    return config_by_name.get(name, DevelopmentConfig)
