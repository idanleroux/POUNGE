"""SocketIO events + real-time match loop manager.

The match simulation runs server-side in pure Python (pongue.sim.Match) inside a
dedicated daemon thread per match at a fixed 120 Hz timestep. Snapshots are
emitted to clients at the snapshot rate. Zero game rules live in JS.
"""
from __future__ import annotations

import threading
import time

from flask import Blueprint, request
from flask_socketio import emit, join_room

from ..extensions import socketio
from ..sim.match import Match
from ..sim import world

sockets_bp = Blueprint("sockets", __name__)

# Default target score / starting HP for a web match; overridden later from the
# run / node configuration (M4).
WEB_TARGET_SCORE = 5
WEB_START_HP = 5


class MatchThread(threading.Thread):
    """Dedicated per-match simulation thread (fixed 120 Hz timestep).

    Owns one Match, steps it every fixed tick, applies the latest client input
    intent, and emits snapshots to the match room at SNAPSHOT_HZ.
    """

    def __init__(self, socketio, match, room: str) -> None:
        super().__init__(daemon=True)
        self.socketio = socketio
        self.match = match
        self.room = room
        self._stop = threading.Event()
        self._paused = threading.Event()
        self._lock = threading.Lock()
        self._pending_input = None
        self._snapshot_every = max(1, world.FIXED_HZ // max(1, world.SNAPSHOT_HZ))

    def run(self) -> None:
        next_tick = time.monotonic()
        ticks = 0
        while not self._stop.is_set():
            if not self._paused.is_set():
                with self._lock:
                    inp = self._pending_input
                    self._pending_input = None
                if inp:
                    self.match.apply_input(inp)
                self.match.step(world.FIXED_DT)
                ticks += 1
                if ticks % self._snapshot_every == 0:
                    snap = self.match.snapshot()
                    try:
                        self.socketio.emit("snapshot", snap, room=self.room)
                    except Exception:
                        # Never let a failed emit kill the sim thread.
                        pass
                if self.match.phase == "gameover":
                    # Final snapshot, then stop the thread.
                    try:
                        self.socketio.emit(
                            "snapshot", self.match.snapshot(), room=self.room
                        )
                    except Exception:
                        pass
                    break
            next_tick += world.FIXED_DT
            delay = max(0.0, next_tick - time.monotonic())
            self._stop.wait(delay)

    def stop(self) -> None:
        self._stop.set()

    def pause(self, paused: bool) -> None:
        if paused:
            self._paused.set()
        else:
            self._paused.clear()

    def toggle_pause(self) -> bool:
        self._paused.set() if not self._paused.is_set() else self._paused.clear()
        return self._paused.is_set()

    def is_paused(self) -> bool:
        return self._paused.is_set()

    def set_input(self, inp: dict) -> None:
        with self._lock:
            self._pending_input = inp


class MatchManager:
    """Tracks live per-match simulation threads."""

    def __init__(self, socketio) -> None:
        self.socketio = socketio
        self._lock = threading.Lock()
        self._threads: dict[str, MatchThread] = {}
        self._sid_run: dict[str, str] = {}

    def get_or_create_match(
        self, run_id: str, seed=None, target_score=WEB_TARGET_SCORE, start_hp=WEB_START_HP
    ) -> MatchThread:
        with self._lock:
            th = self._threads.get(run_id)
            if th is None:
                match = Match(seed=seed, target_score=target_score, start_hp=start_hp)
                th = MatchThread(self.socketio, match, room=run_id)
                th.start()
                self._threads[run_id] = th
            return th

    def get_match(self, run_id: str) -> MatchThread | None:
        with self._lock:
            return self._threads.get(run_id)

    def remove_match(self, run_id: str) -> None:
        with self._lock:
            th = self._threads.pop(run_id, None)
        if th is not None:
            th.stop()

    def set_sid_run(self, sid: str, run_id: str) -> None:
        with self._lock:
            self._sid_run[sid] = run_id

    def sid_run(self, sid: str) -> str | None:
        with self._lock:
            return self._sid_run.get(sid)

    def clear_sid(self, sid: str) -> None:
        with self._lock:
            self._sid_run.pop(sid, None)


manager: MatchManager | None = None


def init_socketio(app, socketio) -> None:
    """Register SocketIO event handlers and the global match manager."""
    global manager
    manager = MatchManager(socketio)
    app.extensions["pongue_match_manager"] = manager

    @socketio.on("connect")
    def on_connect():
        # Nothing to do until the client joins a match room.
        return

    @socketio.on("disconnect")
    def on_disconnect():
        # Auto-pause on disconnect so the match can resume or be forfeited.
        sid = request.sid
        run_id = manager.sid_run(sid) if manager else None
        if run_id:
            th = manager.get_match(run_id) if manager else None
            if th is not None:
                th.pause(True)
            if manager:
                manager.clear_sid(sid)

    @socketio.on("join_match")
    def on_join_match(data):
        sid = request.sid
        run_id = data.get("run_id") if data else None
        if not run_id or manager is None:
            return
        th = manager.get_or_create_match(run_id)
        join_room(run_id)
        manager.set_sid_run(sid, run_id)
        emit("joined", {"run_id": run_id, "phase": th.match.phase})

    @socketio.on("input")
    def on_input(data):
        sid = request.sid
        run_id = manager.sid_run(sid) if manager else None
        if not run_id or manager is None:
            return
        th = manager.get_match(run_id)
        if th is not None:
            th.set_input(data or {})

    @socketio.on("pause_toggle")
    def on_pause_toggle(data):
        sid = request.sid
        run_id = manager.sid_run(sid) if manager else None
        if not run_id or manager is None:
            return
        th = manager.get_match(run_id)
        if th is not None:
            paused = th.toggle_pause()
            emit(
                "pause_state",
                {"paused": paused, "run_id": run_id},
                room=run_id,
            )
