"""PONGUE application entry point.

Run with:  python run.py
Then open: http://localhost:5000

Set PONGUE_BIND_ALL=1 and PORT to serve on the LAN (e.g. from a phone).
"""
from __future__ import annotations

import os
import sys

from dotenv import load_dotenv

# Load .env if present (never fails if missing).
load_dotenv()

from pongue import create_app  # noqa: E402  (import after load_dotenv)

app = create_app()

if __name__ == "__main__":
    host = os.environ.get("PONGUE_HOST", "127.0.0.1")
    if os.environ.get("PONGUE_BIND_ALL", "0") == "1":
        host = "0.0.0.0"
    port = int(os.environ.get("PORT", "5000"))
    debug = os.environ.get("FLASK_DEBUG", "1") == "1"

    # flask-socketio runs its own dev server; threading async mode (pure Python).
    app.run(host=host, port=port, debug=debug, use_reloader=False)
