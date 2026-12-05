"""Upgrade event-bus hooks.

Hooks are plain functions: ``fn(match, event, upg, stacks)`` reacting to match
events published on the Match event bus. Multiple upgrades can hook the same
event; the registry maps event type -> list of functions.
"""
from __future__ import annotations

from .events import Event
from ..sim import world

HOOKS: dict[str, list] = {}

_HIT_COUNTER = "__hit_counter__"

_MAGNET_IDS = {"magnet_edge", "gravity_well", "pull_gravity"}
_CURVE_IDS = {"curveball", "spiral"}
_OVERCHARGE_IDS = {"overcharge", "overload"}
_SHOCK_IDS = {"shock_absorber", "dampening"}


def _counter(match, key):
    return match.__dict__.setdefault(key, 0)


def hook(*names):
    def deco(fn):
        for n in names:
            HOOKS.setdefault(n, []).append(fn)
        return fn
    return deco


@hook("hit")
def _magnet(match, event, upg, stacks):
    """Magnet Edge / Gravity Well / Pull Gravity: pull the ball toward the player paddle."""
    if upg.id in _MAGNET_IDS:
        match.magnet = True


@hook("hit")
def _curveball(match, event, upg, stacks):
    """Curveball / Spiral: bend the ball based on paddle motion each tick."""
    if upg.id in _CURVE_IDS:
        match.curve = True


@hook("hit")
def _overcharge(match, event, upg, stacks):
    """Overcharge / Overload: every Nth hit is a guaranteed strong shot."""
    if upg.id in _OVERCHARGE_IDS:
        every = 3 if upg.id == "overload" else 5
        n = _counter(match, _HIT_COUNTER + "_overcharge") + 1
        match.__dict__[_HIT_COUNTER + "_overcharge"] = n
        if n % every == 0:
            match.smash_next = True


@hook("hit")
def _chain_lightning(match, event, upg, stacks):
    """Chain Lightning: every 3rd consecutive hit shrinks the opponent paddle."""
    if upg.id == "chain_lightning":
        n = _counter(match, _HIT_COUNTER + "_chain") + 1
        match.__dict__[_HIT_COUNTER + "_chain"] = n
        if n % 3 == 0:
            match.opponent.h = max(40.0, match.opponent.h - 15.0)


@hook("conceded")
def _shock_absorber(match, event, upg, stacks):
    """Shock Absorber / Dampening: skip the post-hit speed-up for a few seconds."""
    if upg.id in _SHOCK_IDS:
        seconds = 5 if upg.id == "dampening" else 3
        match.speedup_blocked_until = match.tick + int(seconds * world.FIXED_HZ)


@hook("wall")
def _ricochet(match, event, upg, stacks):
    """Ricochet: wall bounces add a little speed."""
    if upg.id == "ricochet" and match.ball.active:
        b = match.ball
        b.set_speed(min(b.speed() * 1.06, match.ball_speed_mult() * 900.0), b.vx, b.vy)


@hook("ability")
def _smash(match, event, upg, stacks):
    """Smash (default ability): the next paddle hit is stronger."""
    match.smash_next = True


__all__ = ["HOOKS"]
