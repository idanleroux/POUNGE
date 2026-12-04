"""PONGUE application package.

create_app() is the app factory. Blueprints, extensions, CLI commands and the
SocketIO match manager are wired here.
"""
from __future__ import annotations

import os
from typing import Final

from flask import Flask, jsonify, render_template

from . import extensions
from config import get_config

__version__: Final[str] = "0.1.0"


def create_app(config_name: str | None = None) -> Flask:
    """Application factory.

    Builds and configures the Flask app, initializes extensions, registers
    blueprints, CLI commands and error handlers. Auto-creates DB tables on first
    run so `python run.py` just works offline.
    """
    app = Flask(__name__, instance_relative_config=True)
    app.config.from_object(get_config(config_name))

    # Ensure the instance folder exists (holds the SQLite DB).
    try:
        os.makedirs(app.instance_path, exist_ok=True)
    except OSError:
        pass

    extensions.db.init_app(app)
    extensions.socketio.init_app(app)

    # --- Blueprints ---
    from .web.pages import pages_bp
    from .web.api import api_bp
    from .web.sockets import sockets_bp  # registers SocketIO event handlers

    app.register_blueprint(pages_bp)
    app.register_blueprint(api_bp)
    # sockets_bp is a namespace holder for SocketIO handlers; registered below.
    app.register_blueprint(sockets_bp)

    # Health endpoint lives in the pages blueprint (/healthz, /admin/health).

    # --- CLI: initialize the database ---
    @app.cli.command("init-db")
    def init_db():
        """Create all database tables."""
        from .models import Base  # noqa: F401  (ensure models registered)

        extensions.db.create_all()
        print("Database tables created.")

    # Auto-create tables within app context so the dev server just works.
    with app.app_context():
        from .models import Base  # noqa: F401  (ensure models registered with db)

        extensions.db.create_all()

    return app
