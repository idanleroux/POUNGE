"""Seedable random number generator wrapper for deterministic simulation."""
from __future__ import annotations

import random


class SeedableRandom:
    """Thin wrapper around random.Random with a stable API.

    All sim randomness flows through here so a match can be seeded and replayed.
    """

    def __init__(self, seed: int | str | None = None) -> None:
        self._rng = random.Random(seed)

    @property
    def seed(self) -> Any:  # noqa: ANN401
        return self._rng.getstate()[1] if hasattr(self._rng, "getstate") else None

    def seed_random(self, seed: int | str | None) -> None:
        self._rng.seed(seed)

    def random(self) -> float:
        return self._rng.random()

    def uniform(self, a: float, b: float) -> float:
        return self._rng.uniform(a, b)

    def randint(self, a: int, b: int) -> int:
        return self._rng.randint(a, b)

    def choice(self, seq):
        return self._rng.choice(seq)

    def getstate(self):
        return self._rng.getstate()

    def setstate(self, state) -> None:
        self._rng.setstate(state)


from typing import Any  # noqa: E402
