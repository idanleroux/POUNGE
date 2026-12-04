"""Ball and paddle entities with __slots__ (hot-path performance)."""
from __future__ import annotations

import math

from . import world


class Ball:
    __slots__ = ("x", "y", "vx", "vy", "r", "color", "active", "trail")

    def __init__(self, x: float = 0.0, y: float = 0.0) -> None:
        self.x = x
        self.y = y
        self.vx = 0.0
        self.vy = 0.0
        self.r = world.BALL_R
        self.color = "#00ffff"
        self.active = True
        self.trail: list[tuple[float, float]] = []

    def reset(self, x: float, y: float) -> None:
        self.x = x
        self.y = y
        self.vx = 0.0
        self.vy = 0.0
        self.active = True
        self.trail.clear()

    def speed(self) -> float:
        return math.hypot(self.vx, self.vy)

    def set_speed(self, speed: float, vx: float, vy: float) -> None:
        cur = math.hypot(vx, vy)
        if cur <= 0:
            self.vx = speed
            self.vy = 0.0
        else:
            self.vx = vx / cur * speed
            self.vy = vy / cur * speed

    def __repr__(self) -> str:
        return f"Ball(x={self.x:.1f}, y={self.y:.1f}, vx={self.vx:.1f}, vy={self.vy:.1f})"


class Paddle:
    __slots__ = ("x", "y", "w", "h", "vy", "side", "color")

    def __init__(self, x: float, y: float, side: str) -> None:
        self.x = x
        self.y = y
        self.w = world.PADDLE_W
        self.h = world.PADDLE_H
        self.vy = 0.0
        self.side = side  # "left" (player) or "right" (opponent)
        self.color = "#00ff88" if side == "left" else "#ff00ff"

    @property
    def center_y(self) -> float:
        return self.y + self.h / 2.0

    @property
    def left(self) -> float:
        return self.x

    @property
    def right(self) -> float:
        return self.x + self.w

    @property
    def top(self) -> float:
        return self.y

    @property
    def bottom(self) -> float:
        return self.y + self.h

    def clamp_to_arena(self) -> None:
        if self.y < 0:
            self.y = 0.0
            self.vy = 0.0
        if self.y + self.h > world.ARENA_H:
            self.y = world.ARENA_H - self.h
            self.vy = 0.0

    def __repr__(self) -> str:
        return f"Paddle(side={self.side}, y={self.y:.1f})"
