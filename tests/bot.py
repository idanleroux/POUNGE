"""Headless bot: plays Match objects directly (no web layer) for smoke/balance."""
from __future__ import annotations

from pongue.sim import Match, world


class Bot:
    """Simple skill-parametrized bot that feeds inputs into a Match."""

    def __init__(self, skill: str = "medium", seed: int | None = None) -> None:
        self.skill = skill
        self.seed = seed

    def _target_y(self, snap: dict, match: Match) -> float:
        ball = snap["ball"]
        # Predict where the ball will be at the player paddle.
        target = ball["y"]
        if self.skill in ("medium", "high") and ball.get("vx", 0) < 0:
            # Moving toward player: aim at current y with slight error.
            target = ball["y"]
        if self.skill == "low":
            target += (match.rng.random() - 0.5) * 120.0
        elif self.skill == "medium":
            target += (match.rng.random() - 0.5) * 30.0
        # high: near-perfect aim
        return max(0.0, min(world.ARENA_H, target))

    def play(self, match: Match, max_steps: int = 5000) -> dict:
        """Play the match headlessly until game over. Returns the final snapshot."""
        snap = match.snapshot()
        steps = 0
        while snap["phase"] != "gameover" and steps < max_steps:
            match.apply_input({"target_y": self._target_y(snap, match)})
            snap = match.step(world.FIXED_DT)
            steps += 1
        return snap

    def play_many(self, target_score: int = 5, start_hp: int = 5, count: int = 1) -> list[dict]:
        results = []
        for i in range(count):
            match = Match(seed=(self.seed + i if self.seed is not None else None),
                          target_score=target_score, start_hp=start_hp)
            results.append(self.play(match))
        return results


def bot_win_rate(skill: str = "medium", count: int = 50, seed: int = 0) -> float:
    bot = Bot(skill=skill, seed=seed)
    wins = 0
    for snap in bot.play_many(count=count):
        if snap.get("winner") == "player":
            wins += 1
    return wins / count if count else 0.0
