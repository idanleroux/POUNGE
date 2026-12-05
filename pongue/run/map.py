"""Map generation for a run.

A run is 12 nodes in 3 acts of 4. The last node of each act is a boss. Each act
guarantees at least one shop and one rest. All generation is seeded and
deterministic so a run can be regenerated identically (anti-scum).
"""
from __future__ import annotations

import random
from typing import Any
MATCH = "match"
ELITE = "elite"
SHOP = "shop"
REST = "rest"
EVENT = "event"
BOSS = "boss"

NODES_PER_ACT = 4
NUM_ACTS = 3
NUM_NODES = NODES_PER_ACT * NUM_ACTS  # 12


def _pick_non_boss(rng: random.Random) -> str:
    return rng.choice([MATCH, MATCH, ELITE, SHOP, REST, EVENT])


def generate_map(seed: str | int, num_nodes: int = NUM_NODES, num_acts: int = NUM_ACTS) -> list[dict[str, Any]]:
    """Generate a deterministic run map from a seed.

    Returns a list of node dicts: {id, index, act, type, seed}.
    """
    rng = random.Random(str(seed))
    nodes_per_act = num_nodes // num_acts
    nodes: list[dict[str, Any]] = []

    for act in range(1, num_acts + 1):
        start = (act - 1) * nodes_per_act
        for i in range(nodes_per_act):
            idx = start + i
            if i == nodes_per_act - 1:
                ntype = BOSS
            else:
                ntype = _pick_non_boss(rng)

            # Assign an opponent and optional modifier to match-type nodes.
            opponent = None
            modifier = None
            if ntype in (MATCH, ELITE, BOSS):
                opponent = rng.choice(["rookie", "wall", "sprinter", "trickster",
                                       "twins", "ghost", "sniper", "mimic"])
                if rng.random() < 0.35:
                    modifier = rng.choice(["low_gravity_walls", "moving_obstacle",
                                           "shrinking_arena", "double_time",
                                           "mirror_controls", "portals", "speed_lanes"])

            nodes.append(
                {
                    "id": f"n{idx}",
                    "index": idx,
                    "act": act,
                    "type": ntype,
                    "node_seed": rng.randint(0, 2**31 - 1),
                    "opponent": opponent,
                    "modifier": modifier,
                }
            )

    # Guarantee at least one shop and one rest per act (excluding the boss).
    for act in range(1, num_acts + 1):
        start = (act - 1) * nodes_per_act
        end = start + nodes_per_act - 1  # exclude boss
        act_nodes = nodes[start:end]
        present = {n["type"] for n in act_nodes}
        if SHOP not in present:
            for n in act_nodes:
                if n["type"] not in (REST, BOSS):
                    n["type"] = SHOP
                    break
        if REST not in present:
            for n in act_nodes:
                if n["type"] not in (SHOP, BOSS):
                    n["type"] = REST
                    break

    return nodes


def node_type_at(nodes: list[dict], index: int) -> str | None:
    for n in nodes:
        if n["index"] == index:
            return n["type"]
    return None
