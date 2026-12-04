"""SocketIO event handlers + real-time match loop manager.

The match simulation runs server-side in pure Python (pongue.sim). This module
only forwards client inputs into the match and emits snapshots back. Zero game
rules live here.
"""
from __future__ import annotations

from flask import Blueprint, current_app

sockets_bp = Blueprint("sockets", __name__)


@sockets_bp.record
def _on_register(setup_state):
    # Placeholder: real SocketIO handlers are wired in M3 once the sim exists.
    pass
