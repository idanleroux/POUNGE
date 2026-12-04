"""Flask extensions shared across the app.

SQLAlchemy (db) and SocketIO (socketio) are instantiated here without an app so
the create_app factory can bind them later. This keeps the pure-Python sim free
of any Flask imports.
"""
from __future__ import annotations

from flask_sqlalchemy import SQLAlchemy
from flask_socketio import SocketIO

db: SQLAlchemy = SQLAlchemy()
socketio: SocketIO = SocketIO(
    async_mode="threading",
    cors_allowed_origins="*",  # LAN play; tighten for production
    ping_timeout=20,
    ping_interval=5,
)
