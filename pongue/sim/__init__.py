"""Pure-Python simulation package (no Flask imports).

Everything that decides what happens in a match lives here. The server is the
single source of truth; the JS client only draws and forwards input.

Determinism: all gameplay randomness uses a seedable random.Random owned by the
match. The same seed + same recorded inputs must produce identical outcomes.
"""
from __future__ import annotations

from .match import Match
from .rng import SeedableRandom
from .events import EventBus, Event

__all__ = ["Match", "SeedableRandom", "EventBus", "Event"]
