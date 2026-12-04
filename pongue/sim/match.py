"""Match class: the authoritative pure-Python match simulation.

step(inputs, dt) -> snapshot. Runs a fixed 120 Hz timestep internally using a
seedable random.Random. Same seed + same inputs == identical outcome.
"""
from __future__ import annotations

import math
import time
from typing import Any

from . import world, collisions, scoring
from .ball import Ball, Paddle
from .rng import SeedableRandom
from .events import EventBus, Event
from .ai import OpponentAI


class Match:
    """Authoritative match simulation.

    Parameters
    ----------
    seed : int | str | None
        Seed for all gameplay randomness.
    target_score : int
        Points needed to win the match.
    start_hp : int
        Player HP for the run (each conceded point costs 1).
    ai : OpponentAI | None
        Opponent controller (a basic one is created if omitted).
    rng : SeedableRandom | None
        External RNG (a new seeded one is created if omitted).
    """

    def __init__(
        self,
        seed: int | str | None = None,
        target_score: int = world.DEFAULT_TARGET_SCORE,
        start_hp: int = world.DEFAULT_START_HP,
        ai: OpponentAI | None = None,
        rng: SeedableRandom | None = None,
        ball_speed_mult: float = 1.0,
        paddle_speed_mult: float = 1.0,
    ) -> None:
        self.seed = seed
        self.rng = rng if rng is not None else SeedableRandom(seed)
        self.target_score = int(target_score)
        self.start_hp = int(start_hp)
        self.ball_speed_mult = float(ball_speed_mult)
        self.paddle_speed_mult = float(paddle_speed_mult)

        self.ball = Ball(world.ARENA_W / 2.0, world.ARENA_H / 2.0)
        self.player = Paddle(world.PLAYER_PADDLE_X, world.ARENA_H / 2.0 - world.PADDLE_H / 2.0, "left")
        self.opponent = Paddle(world.OPPONENT_PADDLE_X, world.ARENA_H / 2.0 - world.PADDLE_H / 2.0, "right")

        self.ai = ai if ai is not None else OpponentAI()

        self.scores = [0, 0]  # [player, opponent]
        self.hp = start_hp
        self.tick = 0
        self.phase = "serve"  # serve | play | gameover
        self.winner = None  # None | "player" | "opponent"
        self.serve_countdown = world.SERVE_COUNTDOWN_S
        self.rally_time = 0.0

        self._player_target_y = self.player.center_y
        self._last_inputs: dict[str, Any] = {}

        self.bus = EventBus()
        self.events: list[Event] = []

        self._serve_ball()

    # ------------------------------------------------------------------ input
    def apply_input(self, inputs: dict[str, Any]) -> None:
        """Store the latest player input intent (target_y, ability, seq)."""
        if not inputs:
            return
        if "target_y" in inputs and inputs["target_y"] is not None:
            self._player_target_y = float(inputs["target_y"])
        self._last_inputs = dict(inputs)

    # ------------------------------------------------------------------ step
    def step(self, dt: float) -> dict[str, Any]:
        """Advance the simulation by ``dt`` seconds (fixed sub-steps).

        Returns the current snapshot. Deterministic given the same seed and the
        same sequence of ``apply_input`` calls.
        """
        if self.phase == "gameover":
            return self.snapshot()

        # Fixed timestep: accumulate and run 120 Hz sub-steps.
        remaining = dt
        while remaining > 0.0:
            sub = min(world.FIXED_DT, remaining)
            self._fixed_substep(sub)
            remaining -= sub
            self.tick += 1

        return self.snapshot()

    # ------------------------------------------------------------- fixed step
    def _fixed_substep(self, dt: float) -> None:
        if self.phase == "serve":
            self._update_serve(dt)
            return

        if self.phase == "play":
            self._update_play(dt)

    def _update_serve(self, dt: float) -> None:
        self.serve_countdown -= dt
        if self.serve_countdown <= 0.0:
            self.serve_countdown = 0.0
            self._start_rally()
            return  # rally launched; do not zero the velocity below
        # Ball sits at center during serve countdown.
        self.ball.x = world.ARENA_W / 2.0
        self.ball.y = world.ARENA_H / 2.0
        self.ball.vx = 0.0
        self.ball.vy = 0.0
        self.ball.active = False

    def _start_rally(self) -> None:
        """Serve the ball toward whoever just lost the point."""
        self.phase = "play"
        self.rally_time = 0.0
        self.ball.active = True
        self.ball.x = world.ARENA_W / 2.0
        self.ball.y = world.ARENA_H / 2.0

        # Serve toward the loser of the last point.
        if self.winner == "opponent":
            # Opponent scored -> serve toward the player (left).
            toward_player = True
        elif self.winner == "player":
            toward_player = False
        else:
            toward_player = True  # first serve: toward player

        vx, vy = scoring.serve_angle_toward(toward_player, self.rng)
        self.ball.set_speed(world.BASE_SPEED * self.ball_speed_mult, vx, vy)
        self.bus.publish("serve", self.tick, vx=self.ball.vx, vy=self.ball.vy)

    def _update_play(self, dt: float) -> None:
        self.rally_time += dt

        # --- Move paddles ---
        self._move_paddle_toward(self.player, self._player_target_y, dt)
        ai_target = self.ai.update(
            dt,
            self.opponent.y,
            self.opponent.h,
            self.opponent.x,
            world.ARENA_H,
            [self.ball],
            self.rng,
        )
        self._move_paddle_toward(self.opponent, ai_target, dt)

        # --- Move ball ---
        b = self.ball
        b.x += b.vx * dt
        b.y += b.vy * dt

        # --- Top / bottom wall collisions (swept) ---
        self._resolve_walls(b)

        # --- Paddle collisions (swept circle-vs-AABB) ---
        self._resolve_paddle_collision(b, self.player, toward_player=True)
        self._resolve_paddle_collision(b, self.opponent, toward_player=False)

        # --- Scoring ---
        if b.x < -b.r:
            self._concede(opponent_scored=True)
        elif b.x > world.ARENA_W + b.r:
            self._concede(opponent_scored=False)

        # --- Rally failsafe ---
        if self.rally_time > world.RALLY_FAILSAFE_S:
            self._nudge_speed_up()
            self.rally_time = 0.0

    def _resolve_walls(self, b: Ball) -> None:
        # Top wall.
        if b.y - b.r < 0.0 and b.vy < 0:
            t = collisions.sweep_circle_wall(b.y, b.vy, b.r, top=True, dt=world.FIXED_DT)
            if t is not None:
                # Rewind to impact, reflect, then continue remaining sub-step.
                b.x += b.vx * t
                b.y += b.vy * t
                b.vy = -b.vy
                b.y = b.r  # sit on wall
                remaining = world.FIXED_DT - t
                b.x += b.vx * remaining
                b.y += b.vy * remaining
            self.bus.publish("wall", self.tick, side="top")
        # Bottom wall.
        elif b.y + b.r > world.ARENA_H and b.vy > 0:
            t = collisions.sweep_circle_wall(b.y, b.vy, b.r, top=False, dt=world.FIXED_DT)
            if t is not None:
                b.x += b.vx * t
                b.y += b.vy * t
                b.vy = -b.vy
                b.y = world.ARENA_H - b.r
                remaining = world.FIXED_DT - t
                b.x += b.vx * remaining
                b.y += b.vy * remaining
            self.bus.publish("wall", self.tick, side="bottom")

    def _resolve_paddle_collision(self, b: Ball, paddle: Paddle, toward_player: bool) -> None:
        """Swept circle-vs-AABB collision with a paddle. Reflects + hit angle."""
        if not b.active:
            return
        # Only collide when the ball is traveling toward this paddle.
        if toward_player and b.vx > 0:
            return  # ball moving right, away from player paddle
        if not toward_player and b.vx < 0:
            return  # ball moving left, away from opponent paddle

        toi = collisions.sweep_circle_aabb(
            b.x, b.y, b.vx, b.vy, b.r,
            paddle.x, paddle.y, paddle.w, paddle.h, world.FIXED_DT,
        )
        if toi is None:
            return

        # Move to impact point.
        b.x += b.vx * toi
        b.y += b.vy * toi

        # Reflect horizontal velocity (paddle face is vertical).
        b.vx = -b.vx

        # Hit angle based on where it struck the paddle face.
        angle = scoring.hit_angle_from_paddle(b.y, paddle)
        speed = min(b.speed() * world.SPEEDUP, world.MAX_SPEED)

        # Direction: away from this paddle.
        if toward_player:
            # Hit the player paddle -> ball travels right (toward opponent).
            base_vx = abs(math.cos(angle)) * speed
        else:
            # Hit the opponent paddle -> ball travels left (toward player).
            base_vx = -abs(math.cos(angle)) * speed
        base_vy = math.sin(angle) * speed

        # Add a little of paddle velocity as spin.
        base_vy += paddle.vy * 0.15

        # Ensure a minimum horizontal component so rallies never go vertical.
        min_hx = 120.0
        if abs(base_vx) < min_hx:
            base_vx = math.copysign(min_hx, base_vx)

        b.set_speed(speed, base_vx, base_vy)

        # Nudge the ball out of the paddle to prevent sticking.
        if toward_player:
            b.x = paddle.right + b.r + 1.0
        else:
            b.x = paddle.left - b.r - 1.0

        event_type = "strong_hit" if speed > world.MAX_SPEED * 0.85 else "hit"
        self.bus.publish(
            event_type,
            self.tick,
            paddle=paddle.side,
            speed=speed,
            angle=angle,
        )

    def _concede(self, opponent_scored: bool) -> None:
        """A point ended. Opponent scored => player loses 1 HP."""
        self.ball.active = False
        self.phase = "serve"
        self.serve_countdown = world.SERVE_COUNTDOWN_S
        self.rally_time = 0.0
        self.winner = "opponent" if opponent_scored else "player"
        if opponent_scored:
            self.scores[1] += 1
            self.hp -= 1
        else:
            self.scores[0] += 1
        self.bus.publish(
            "score",
            self.tick,
            opponent_scored=opponent_scored,
            scores=list(self.scores),
            hp=self.hp,
        )
        self._check_game_over()

    def _check_game_over(self) -> None:
        if self.hp <= 0:
            self.phase = "gameover"
            self.winner = "opponent"
            self.bus.publish("gameover", self.tick, winner="opponent")
        elif self.scores[0] >= self.target_score:
            self.phase = "gameover"
            self.winner = "player"
            self.bus.publish("gameover", self.tick, winner="player")
        elif self.scores[1] >= self.target_score:
            self.phase = "gameover"
            self.winner = "opponent"
            self.bus.publish("gameover", self.tick, winner="opponent")

    def _nudge_speed_up(self) -> None:
        b = self.ball
        if not b.active:
            return
        # The failsafe may briefly exceed the normal speed cap to guarantee the
        # rally eventually ends (prevents a softlock/endless rally).
        speed = min(b.speed() * 1.15, world.MAX_SPEED * 1.5)
        b.set_speed(speed, b.vx, b.vy)
        self.bus.publish("rally_failsafe", self.tick, speed=speed)

    def _move_paddle_toward(self, paddle: Paddle, target_y: float, dt: float) -> None:
        diff = target_y - paddle.center_y
        step = world.PADDLE_MAX_SPEED * self.paddle_speed_mult * dt
        if abs(diff) <= step:
            paddle.y = target_y - paddle.h / 2.0
        else:
            paddle.y += math.copysign(step, diff)
        paddle.clamp_to_arena()

    def _serve_ball(self) -> None:
        """First serve: place ball at center, inactive until countdown."""
        self.ball.reset(world.ARENA_W / 2.0, world.ARENA_H / 2.0)
        self.ball.active = False

    # ------------------------------------------------------------------ snapshot
    def snapshot(self) -> dict[str, Any]:
        """Server-authoritative state snapshot for the client (JSON-safe)."""
        taken = self.events
        self.events = []
        return {
            "tick": self.tick,
            "t": self.tick * world.FIXED_DT,
            "phase": self.phase,
            "winner": self.winner,
            "scores": list(self.scores),
            "target_score": self.target_score,
            "hp": self.hp,
            "serve_countdown": max(0.0, self.serve_countdown),
            "rally_time": self.rally_time,
            "ball": {
                "x": self.ball.x,
                "y": self.ball.y,
                "vx": self.ball.vx,
                "vy": self.ball.vy,
                "r": self.ball.r,
                "color": self.ball.color,
                "active": self.ball.active,
            },
            "balls": [
                {
                    "x": self.ball.x,
                    "y": self.ball.y,
                    "vx": self.ball.vx,
                    "vy": self.ball.vy,
                    "r": self.ball.r,
                    "color": self.ball.color,
                    "active": self.ball.active,
                }
            ],
            "paddles": [
                {
                    "x": self.player.x,
                    "y": self.player.y,
                    "w": self.player.w,
                    "h": self.player.h,
                    "side": self.player.side,
                    "color": self.player.color,
                },
                {
                    "x": self.opponent.x,
                    "y": self.opponent.y,
                    "w": self.opponent.w,
                    "h": self.opponent.h,
                    "side": self.opponent.side,
                    "color": self.opponent.color,
                },
            ],
            "events": [{"type": e.type, "tick": e.tick, "data": dict(e.data)} for e in taken],
        }
