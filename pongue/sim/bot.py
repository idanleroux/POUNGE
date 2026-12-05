"""Headless simulation bot used by the run state machine (and tests) to play
Match objects directly, with no web layer. Skill parametrized: low/medium/high.

The bot is deliberately imperfect: it has a reaction delay, aim error, and is
limited by paddle speed — so fast balls can still get past it.
"""
from __future__ import annotations

from pongue.sim import world
from pongue.sim.match import Match


class Bot:
    def __init__(self, skill: str = "medium") -> None:
        self.skill = skill
        # Skill parameters: (reaction delay ticks, aim noise pixels, react-when-closer-than x)
        self._params = {
            "low": (40, 320.0, 600.0),
            "medium": (26, 230.0, 700.0),
            "high": (20, 190.0, 780.0),
        }.get(skill, (26, 230.0, 700.0))
        self._last_target: float | None = None

    def _target_y(self, snap: dict, match: Match, rng) -> float:
        ball = snap["ball"]
        # Only react when the ball travels toward the player (left) AND is
        # close enough that reaction time matters (simulates human latency).
        delay, noise, react_x = self._params
        if ball.get("vx", 0) < 0 and ball.get("x", 0) < react_x:
            if match.tick % max(1, delay) == 0:
                # Retarget: aim at the ball with skill-dependent noise.
                self._last_target = float(ball["y"]) + (rng.random() - 0.5) * noise
        # Clamp and return the (possibly stale) target.
        if self._last_target is None:
            self._last_target = float(ball["y"])
        return max(0.0, min(world.ARENA_H, self._last_target))

    def play(self, match: Match, max_steps: int = 6000) -> dict:
        snap = match.snapshot()
        rng = match.rng
        self._last_target = float(snap["ball"]["y"])
        steps = 0
        while snap["phase"] != "gameover" and steps < max_steps:
            match.apply_input({"target_y": self._target_y(snap, match, rng), "seq": steps})
            snap = match.step(world.FIXED_DT)
            steps += 1
        return snap
