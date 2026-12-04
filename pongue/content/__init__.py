"""PONGUE content — data-driven game content (upgrades, opponents, bosses, modifiers, events, unlocks).

Content is plain Python data so it's easy to author, test, and extend without
touching the simulation. Each module exposes a registry dict keyed by id.
"""
from __future__ import annotations
