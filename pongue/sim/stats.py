"""Stat modifier pipeline for upgrade composition.

StatNode represents a stat with a base value and a list of modifiers.
Modifiers are flat (additive) or percent (multiplicative) and are applied in
order: sum all flats, then apply percents multiplicatively. Upgrades register
modifiers via the stat pipeline (M5); this module holds the core pipeline.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass
class StatModifier:
    kind: str  # "flat" or "percent"
    value: float
    stat: str = ""  # which stat this modifies (paddle_speed, ball_speed, ...)
    source: str = ""  # upgrade id
    description: str = ""

    def apply(self, base: float) -> float:
        if self.kind == "flat":
            return base + self.value
        if self.kind == "percent":
            return base * (1.0 + self.value)
        return base


class StatPipeline:
    """Composes modifiers into a final stat value.

    Order: base + sum(flats), then multiply by (1 + percent) for each percent
    modifier. Percent modifiers stack multiplicatively.
    """

    def __init__(self) -> None:
        self.modifiers: list[StatModifier] = []

    def add(self, modifier: StatModifier) -> None:
        self.modifiers.append(modifier)

    def clear(self) -> None:
        self.modifiers.clear()

    def compute(self, base: float) -> float:
        total = base
        flat_sum = 0.0
        percent_mul = 1.0
        for m in self.modifiers:
            if m.kind == "flat":
                flat_sum += m.value
            elif m.kind == "percent":
                percent_mul *= 1.0 + m.value
        total = base + flat_sum
        total *= percent_mul
        return total
