"""Match modifiers — composable rule twists shown before play.

None may make a match unwinnable (the bot tests that).
"""
from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class Modifier:
    id: str
    name: str
    description: str
    # Flags read by Match / content to change rules.
    low_gravity: bool = False
    fog: bool = False
    moving_obstacle: bool = False
    shrinking_arena: bool = False
    double_time: bool = False
    mirror_controls: bool = False
    portals: bool = False
    speed_lanes: bool = False


MODIFIERS: dict[str, Modifier] = {}


def register(m: Modifier) -> Modifier:
    MODIFIERS[m.id] = m
    return m


def get(uid: str) -> Modifier | None:
    return MODIFIERS.get(uid)


def all_modifiers() -> list[Modifier]:
    return list(MODIFIERS.values())


register(Modifier(id="low_gravity_walls", name="Low Gravity Walls",
                  description="Balls arc higher off top/bottom walls.",
                  low_gravity=True))
register(Modifier(id="fog", name="Fog",
                  description="Render flag: the far side of the arena is dimmer.",
                  fog=True))
register(Modifier(id="moving_obstacle", name="Moving Obstacle",
                  description="A slow barrier drifts across midfield.",
                  moving_obstacle=True))
register(Modifier(id="shrinking_arena", name="Shrinking Arena",
                  description="Playable height shrinks over the match.",
                  shrinking_arena=True))
register(Modifier(id="double_time", name="Double Time",
                  description="Ball speeds up twice as fast per hit.",
                  double_time=True))
register(Modifier(id="mirror_controls", name="Mirror Controls",
                  description="Up moves down and vice-versa (telegraphed).",
                  mirror_controls=True))
register(Modifier(id="portals", name="Portals",
                  description="Side portals wrap the ball to the other side.",
                  portals=True))
register(Modifier(id="speed_lanes", name="Speed Lanes",
                  description="Horizontal lanes boost or brake the ball.",
                  speed_lanes=True))
