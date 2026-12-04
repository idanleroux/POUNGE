"""Scoring and serve rules for a match."""
from __future__ import annotations

import math

from . import world


def default_target_score(elite: bool = False) -> int:
    return world.ELITE_TARGET_SCORE if elite else world.DEFAULT_TARGET_SCORE


def serve_angle_toward(toward_player: bool, rng) -> tuple[float, float]:
    """Return a shallow random (vx, vy) direction for a serve.

    toward_player=True  -> ball travels left (toward the player).
    toward_player=False -> ball travels right (toward the opponent).
    Angle is shallow (within ~28 deg of horizontal) so serves are fair.
    """
    # Shallow angle: +/- 0.49 rad (~28 deg).
    angle = rng.uniform(-0.49, 0.49)
    speed = world.BASE_SPEED
    vx = math.cos(angle) * speed
    vy = math.sin(angle) * speed
    if toward_player:
        vx = -abs(vx)
    else:
        vx = abs(vx)
    return vx, vy


def hit_angle_from_paddle(ball_y: float, paddle: "Paddle") -> float:
    """Return hit angle in radians from where the ball struck the paddle.

    Center hit -> 0 (flat). Top edge -> -MAX_HIT_ANGLE (up). Bottom edge ->
    +MAX_HIT_ANGLE (down). Clamped to [-MAX_HIT_ANGLE, MAX_HIT_ANGLE].
    """
    rel = (ball_y - paddle.center_y) / (paddle.h / 2.0)
    rel = max(-1.0, min(1.0, rel))
    return -rel * world.MAX_HIT_ANGLE
