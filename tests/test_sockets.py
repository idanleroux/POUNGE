"""M3: SocketIO real-time match round-trip tests."""
from __future__ import annotations

import time

from pongue.extensions import socketio
from pongue.sim.match import Match


def _wait_for_event(client, name, timeout=2.0):
    deadline = time.time() + timeout
    while time.time() < deadline:
        for packet in client.get_received():
            if packet.get("name") == name:
                return packet
        time.sleep(0.02)
    return None


def test_socketio_join_and_snapshot(app):
    client = socketio.test_client(app)
    client.connect()
    client.get_received()  # clear connect/ack packets

    client.emit("join_match", {"run_id": "sock-run-1"})
    packet = _wait_for_event(client, "snapshot")
    assert packet is not None, "no snapshot received after joining"
    snap = packet["args"][0]
    assert snap["phase"] in ("serve", "play")
    assert "ball" in snap and "paddles" in snap

    client.emit("input", {"target_y": 360.0, "seq": 1, "ability": False})
    time.sleep(0.1)
    packet = _wait_for_event(client, "snapshot")
    assert packet is not None
    client.disconnect()


def test_match_creation_and_step():
    match = Match(seed=42, target_score=5, start_hp=5)
    snap = match.step(1 / 60.0)
    assert snap["phase"] in ("serve", "play")
    assert "tick" in snap
