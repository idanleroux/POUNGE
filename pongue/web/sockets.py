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
from .. import models
from ..repositories import build_repos
from ..run.map import node_type_at, NODES_PER_ACT, NUM_NODES
from ..run.state import RunMachine

sockets_bp = Blueprint("sockets", __name__)

# Default target score / starting HP for a web match; overridden per run/node.
WEB_TARGET_SCORE = 5
WEB_START_HP = 5


class MatchThread(threading.Thread):
    """Dedicated per-match simulation thread (fixed 120 Hz timestep).

    Owns one Match, steps it every fixed tick, applies the latest client input
    intent, and emits snapshots to the match room at SNAPSHOT_HZ. When the match
    reaches gameover it emits a final snapshot plus ``match_ended`` and stops.
    """

    def __init__(self, socketio, match, room: str, on_end=None) -> None:
        super().__init__(daemon=True)
        self.socketio = socketio
        self.match = match
        self.room = room
        self.on_end = on_end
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
                    self._emit_snapshot()
                if self.match.phase == "gameover":
                    self._emit_snapshot()
                    try:
                        self.socketio.emit(
                            "match_ended",
                            {"run_id": self.room, "snapshot": self.match.snapshot()},
                            room=self.room,
                        )
                    except Exception:
                        pass
                    if self.on_end is not None:
                        try:
                            self.on_end(self.match)
                        except Exception:
                            pass
                    break
            next_tick += world.FIXED_DT
            delay = max(0.0, next_tick - time.monotonic())
            self._stop.wait(delay)

    def _emit_snapshot(self) -> None:
        try:
            self.socketio.emit("snapshot", self.match.snapshot(), room=self.room)
        except Exception:
            pass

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
        self._on_end = None  # callback(run_id, final_snapshot)

    def set_on_end(self, cb) -> None:
        self._on_end = cb

    def get_or_create_match(
        self,
        run_id: str,
        seed=None,
        target_score=WEB_TARGET_SCORE,
        start_hp=WEB_START_HP,
    ) -> MatchThread:
        with self._lock:
            th = self._threads.get(run_id)
            if th is None:
                match = Match(seed=seed, target_score=target_score, start_hp=start_hp)
                th = MatchThread(self.socketio, match, room=run_id,
                                 on_end=lambda m: self._handle_match_end(run_id, m.snapshot()))
                th.start()
                self._threads[run_id] = th
            return th

    def _handle_match_end(self, run_id: str, final_snapshot: dict) -> None:
        if self._on_end is not None:
            try:
                self._on_end(run_id, final_snapshot)
            except Exception:
                pass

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

    def on_match_end(run_id: str, final_snapshot: dict) -> None:
        """Called by a match thread when a match reaches gameover.

        Applies the match result to the run and advances the node (game over /
        victory / next node). Runs inside a Flask app context so the DB session
        works.
        """
        repos = build_repos(supabase_enabled=app.config.get("SUPABASE_ENABLED", False))
        machine = RunMachine(repos)
        with app.app_context():
            run = repos.run.get_run(run_id)
            if run is None or run.status != "active":
                return
            nodes = (run.map or {}).get("nodes", [])
            node = next((n for n in nodes if n["index"] == run.node_index), None)
            if node is None:
                return
            outcome = machine.apply_match_result(run, node, final_snapshot)
            outcomes = run.map.setdefault("outcomes", {})
            outcomes[str(run.node_index)] = {
                "type": node["type"],
                "match": outcome,
                "hp": run.hp,
                "coins": run.coins,
            }
            machine._finalize_node(run, node, outcome)
            repos.run.save_run(run)

    manager.set_on_end(on_match_end)

    @socketio.on("connect")
    def on_connect():
        return

    @socketio.on("disconnect")
    def on_disconnect():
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
        # Seed the match from the run's current node so the sim is deterministic
        # and tied to the run (anti-scum).
        seed = None
        target_score = WEB_TARGET_SCORE
        start_hp = WEB_START_HP
        try:
            run = models.db.session.get(models.Run, run_id)
            if run is not None:
                nodes = (run.map or {}).get("nodes", [])
                node = next((n for n in nodes if n["index"] == run.node_index), None)
                if node is not None:
                    seed = node.get("node_seed")
                    target_score = 7 if node["type"] == "elite" else run.target_score
                    start_hp = run.hp
        except Exception:
            pass

        th = manager.get_or_create_match(run_id, seed=seed, target_score=target_score,
                                         start_hp=start_hp)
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
            emit("pause_state", {"paused": paused, "run_id": run_id}, room=run_id)
