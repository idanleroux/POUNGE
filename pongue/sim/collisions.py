"""Swept (continuous) collision detection so fast balls never tunnel.

Circle vs AABB (paddle) and circle vs horizontal line (top/bottom walls).
All functions return the time-of-impact (toi) in [0, 1] fraction of a fixed
sub-step, or None if no collision occurs this sub-step.
"""
from __future__ import annotations

import math

from . import world


def sweep_circle_aabb(
    cx: float,
    cy: float,
    vx: float,
    vy: float,
    r: float,
    ax: float,
    ay: float,
    aw: float,
    ah: float,
    dt: float,
) -> float | None:
    """Earliest time in [0, dt] that a moving circle hits an AABB.

    Treats the ball as a point and inflates the AABB by the radius, then uses
    the slab (ray-vs-AABB) method. Returns impact time or None.
    """
    # Inflate the AABB by radius.
    min_x = ax - r
    min_y = ay - r
    max_x = ax + aw + r
    max_y = ay + ah + r

    # Ray origin = circle center, direction = velocity.
    origin_x, origin_y = cx, cy
    dir_x, dir_y = vx, vy

    t_enter = 0.0
    t_exit = dt

    # X slabs.
    if abs(dir_x) < 1e-9:
        if origin_x < min_x or origin_x > max_x:
            return None
    else:
        inv = 1.0 / dir_x
        t1 = (min_x - origin_x) * inv
        t2 = (max_x - origin_x) * inv
        t_enter = max(t_enter, min(t1, t2))
        t_exit = min(t_exit, max(t1, t2))

    # Y slabs.
    if abs(dir_y) < 1e-9:
        if origin_y < min_y or origin_y > max_y:
            return None
    else:
        inv = 1.0 / dir_y
        t1 = (min_y - origin_y) * inv
        t2 = (max_y - origin_y) * inv
        t_enter = max(t_enter, min(t1, t2))
        t_exit = min(t_exit, max(t1, t2))

    if t_enter > t_exit or t_enter < 0.0 or t_enter > dt:
        return None
    if t_exit < 0.0:
        return None
    return max(0.0, t_enter)


def sweep_circle_wall(
    cy: float, vy: float, r: float, top: bool, dt: float
) -> float | None:
    """Time in [0, dt] that a circle hits the top (top=True) or bottom wall."""
    if top:
        # Hitting the top wall: center crosses y = r while moving up.
        if vy >= 0:
            return None
        # time to reach y = r
        t = (r - cy) / vy  # vy negative -> positive t
        if 0.0 <= t <= dt:
            return t
        return None
    else:
        # Bottom wall: center crosses y = ARENA_H - r while moving down.
        if vy <= 0:
            return None
        target = world.ARENA_H - r
        t = (target - cy) / vy
        if 0.0 <= t <= dt:
            return t
        return None


def reflect_velocity(vx: float, vy: float, normal_x: float, normal_y: float) -> tuple[float, float]:
    """Reflect a velocity vector across a surface with the given unit normal."""
    dot = vx * normal_x + vy * normal_y
    rx = vx - 2.0 * dot * normal_x
    ry = vy - 2.0 * dot * normal_y
    return rx, ry


def clamp(value: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, value))
