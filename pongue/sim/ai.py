"""Opponent AI for the pure-Python sim.

AI = reaction delay, prediction accuracy (wall bounces?), max speed, aim error,
personality. Never perfect; the server exposes snapshot flags so the client can
telegraph behaviour. Archetypes are defined in content/opponents.py (M6); this
module holds the shared AI controller.
"""
from __future__ import annotations

from typing import Any


class OpponentAI:
    """Controls one opponent paddle.

    Parameters:
        reaction_delay_s: seconds before the AI reacts to a new ball state.
        predict_bounces: whether it predicts top/bottom wall bounces.
        max_speed: paddle speed cap.
        aim_error: radians of aiming error added to the target.
        personality: flavor string (rookie/wall/sprinter/...).
    """

    def __init__(
        self,
        *,
        reaction_delay_s: float = 0.15,
        predict_bounces: bool = False,
        max_speed: float = 560.0,
        aim_error: float = 0.0,
        personality: str = "basic",
    ) -> None:
        self.reaction_delay_s = reaction_delay_s
        self.predict_bounces = predict_bounces
        self.max_speed = max_speed
        self.aim_error = aim_error
        self.personality = personality
        self._reaction_timer = 0.0
        self._cached_target_y: float | None = None

    def reset(self) -> None:
        self._reaction_timer = 0.0
        self._cached_target_y = None

    def update(
        self,
        dt: float,
        paddle_y: float,
        paddle_h: float,
        paddle_x: float,
        arena_h: float,
        balls: list[Any],
        rng,
    ) -> float:
        """Return the target paddle Y for this frame (continuous target).

        Only reacts when the ball is moving toward the opponent (vx > 0).
        """
        self._reaction_timer += dt
        target_y = paddle_y + paddle_h / 2.0  # default: stay put

        # Pick the ball closest to midfield / most threatening.
        target_ball = None
        for b in balls:
            if not b.active:
                continue
            if b.vx <= 0:
                continue  # moving away from opponent
            if target_ball is None or b.x > target_ball.x:
                target_ball = b

        if target_ball is not None and self._reaction_timer >= self.reaction_delay_s:
            self._reaction_timer = 0.0
            target_y = self._predict_ball_y(
                target_ball, paddle_x, arena_h, paddle_h
            )
            # Aim error: shake the target slightly so the AI isn't perfect.
            if self.aim_error > 0:
                target_y += rng.uniform(-self.aim_error, self.aim_error) * 60.0
            self._cached_target_y = target_y
        elif self._cached_target_y is not None:
            target_y = self._cached_target_y

        # Clamp to arena bounds (the paddle clamps itself too).
        return max(paddle_h / 2.0, min(arena_h - paddle_h / 2.0, target_y))

    def _predict_ball_y(self, ball: Any, paddle_x: float, arena_h: float, paddle_h: float) -> float:
        """Predict the ball's Y when it reaches the opponent's paddle X."""
        if ball.vx <= 0:
            return ball.y
        # Time for ball to reach paddle X (center of paddle).
        distance = (paddle_x + ball.vx * 0) - ball.x  # placeholder
        t = (paddle_x - ball.x) / ball.vx
        if t < 0:
            t = 0
        y = ball.y + ball.vy * t

        if self.predict_bounces:
            # Reflect off top/bottom walls until within the arena.
            r = ball.r
            while y < r or y > arena_h - r:
                if y < r:
                    y = 2.0 * r - y
                    ball_vy_reflected = abs(ball.vy)
                else:
                    y = 2.0 * (arena_h - r) - y
                    ball_vy_reflected = -abs(ball.vy)
        return y
