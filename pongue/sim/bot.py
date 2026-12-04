"""Headless simulation bot used by the run state machine (and tests) to play
Match objects directly, with no web layer. Skill parametrized: low/medium/high.
"""
from __future__ import annotations

from pongue.sim import world
from pongue.sim.match import Match


class Bot:
    def __init__(self, skill: str = "medium") -> None:
        self.skill = skill

    def _target_y(self, snap: dict, rng) -> float:
        ball = snap["ball"]
        target = float(ball["y"])
        # Only intercept when the ball is travelling toward the player (left).
        if ball.get("vx", 0) < 0:
            if self.skill == "low":
                target += (rng.random() - 0.5) * 140.0
            elif self.skill == "medium":
                target += (rng.random() - 0.5) * 40.0
            # high: near-perfect aim (noise ~0)
        return max(0.0, min(world.ARENA_H, target))

    def play(self, match: Match, max_steps: int = 6000) -> dict:
        snap = match.snapshot()
        rng = match.rng
        steps = 0
        while snap["phase"] != "gameover" and steps < max_steps:
            match.apply_input({"target_y": self._target_y(snap, rng), "seq": steps})
            snap = match.step(world.FIXED_DT)
            steps += 1
        return snap
