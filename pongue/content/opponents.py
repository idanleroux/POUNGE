"""Opponent archetypes.

Each archetype is a personality: reaction delay, bounce prediction, max speed,
aim error. The server exposes these as snapshot flags so the client can
telegraph behaviour. Archetypes are never perfect.
"""
from __future__ import annotations

from dataclasses import dataclass

from ..sim.ai import OpponentAI


@dataclass
class OpponentArchetype:
    id: str
    name: str
    description: str
    reaction_delay_s: float
    predict_bounces: bool
    max_speed: float
    aim_error: float
    paddle_height: float | None = None  # override opponent paddle height


ARCHETYPES: dict[str, OpponentArchetype] = {}


def register(a: OpponentArchetype) -> OpponentArchetype:
    ARCHETYPES[a.id] = a
    return a


def get(uid: str) -> OpponentArchetype | None:
    return ARCHETYPES.get(uid)


def all_opponents() -> list[OpponentArchetype]:
    return list(ARCHETYPES.values())


# --------------------------------------------------------------------------- archetypes
register(OpponentArchetype(
    id="rookie", name="Rookie",
    description="Slow and reactive; does not predict wall bounces.",
    reaction_delay_s=0.25, predict_bounces=False, max_speed=400.0, aim_error=0.15))

register(OpponentArchetype(
    id="wall", name="The Wall",
    description="Big, slow, very predictable.",
    reaction_delay_s=0.10, predict_bounces=True, max_speed=300.0, aim_error=0.05,
    paddle_height=160.0))

register(OpponentArchetype(
    id="sprinter", name="Sprinter",
    description="Fast and small, but mispredicts bounces.",
    reaction_delay_s=0.08, predict_bounces=False, max_speed=720.0, aim_error=0.20,
    paddle_height=80.0))

register(OpponentArchetype(
    id="trickster", name="Trickster",
    description="Fake-outs and sudden aim shifts.",
    reaction_delay_s=0.15, predict_bounces=True, max_speed=520.0, aim_error=0.30))

register(OpponentArchetype(
    id="twins", name="Twins",
    description="Two small paddles zone-defending (approximated as one quick paddle).",
    reaction_delay_s=0.10, predict_bounces=True, max_speed=640.0, aim_error=0.10,
    paddle_height=70.0))

register(OpponentArchetype(
    id="ghost", name="Ghost",
    description="Periodically semi-transparent; steady and accurate.",
    reaction_delay_s=0.15, predict_bounces=True, max_speed=460.0, aim_error=0.10))

register(OpponentArchetype(
    id="sniper", name="Sniper",
    description="Aims at your far edge; very accurate.",
    reaction_delay_s=0.10, predict_bounces=True, max_speed=500.0, aim_error=0.02))

register(OpponentArchetype(
    id="mimic", name="Mimic",
    description="Copies one of your upgrades for the match (visually telegraphed).",
    reaction_delay_s=0.15, predict_bounces=True, max_speed=560.0, aim_error=0.10))


def make_ai(archetype_id: str) -> OpponentAI:
    a = get(archetype_id)
    if a is None:
        a = get("rookie")
    return OpponentAI(
        reaction_delay_s=a.reaction_delay_s,
        predict_bounces=a.predict_bounces,
        max_speed=a.max_speed,
        aim_error=a.aim_error,
        personality=archetype_id,
    )
