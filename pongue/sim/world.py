"""Arena / world constants for the pure-Python simulation.

All units are logical simulation units. The arena is 1280x720; the client
letterbox-scales it to fit the viewport. The server never renders.
"""
from __future__ import annotations

# Arena
ARENA_W: float = 1280.0
ARENA_H: float = 720.0

# Paddle
PADDLE_W: float = 16.0
PADDLE_H: float = 120.0
PADDLE_MAX_SPEED: float = 900.0
PLAYER_PADDLE_X: float = 30.0
OPPONENT_PADDLE_X: float = ARENA_W - 30.0 - PADDLE_W

# Ball
BALL_R: float = 10.0
BASE_SPEED: float = 520.0
SPEEDUP: float = 1.04  # per paddle hit
MAX_SPEED: float = 1400.0
MAX_HIT_ANGLE: float = 1.0471975512  # 60 deg in radians

# Scoring
DEFAULT_TARGET_SCORE: int = 5
ELITE_TARGET_SCORE: int = 7

# Serve
SERVE_COUNTDOWN_S: float = 1.0

# HP
DEFAULT_START_HP: int = 5

# Timing
FIXED_HZ: int = 120
FIXED_DT: float = 1.0 / FIXED_HZ
SNAPSHOT_HZ: int = 40
RALLY_FAILSAFE_S: float = 25.0

__all__ = [
    "ARENA_W",
    "ARENA_H",
    "PADDLE_W",
    "PADDLE_H",
    "PADDLE_MAX_SPEED",
    "PLAYER_PADDLE_X",
    "OPPONENT_PADDLE_X",
    "BALL_R",
    "BASE_SPEED",
    "SPEEDUP",
    "MAX_SPEED",
    "MAX_HIT_ANGLE",
    "DEFAULT_TARGET_SCORE",
    "ELITE_TARGET_SCORE",
    "SERVE_COUNTDOWN_S",
    "DEFAULT_START_HP",
    "FIXED_HZ",
    "FIXED_DT",
    "SNAPSHOT_HZ",
    "RALLY_FAILSAFE_S",
]
