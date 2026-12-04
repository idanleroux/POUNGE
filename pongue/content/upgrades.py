"""Upgrades — data-driven build crafting.

Each upgrade is a dataclass: id, name, description, rarity, tags, stackable,
max_stacks, evolves_to, effect.

M4: effects are simple numeric deltas applied to run/match state by RunService.
M5 migrates these to the event bus + stat modifier pipeline (hooks: on_hit,
on_score, on_conceded, on_serve, on_tick, on_ability, modify_stats).
"""
from __future__ import annotations

from dataclasses import dataclass, field

RARITY_COMMON = "common"
RARITY_UNCOMMON = "uncommon"
RARITY_RARE = "rare"
RARITY_LEGENDARY = "legendary"


@dataclass
class Upgrade:
    id: str
    name: str
    description: str
    rarity: str = RARITY_COMMON
    tags: list[str] = field(default_factory=list)
    stackable: bool = False
    max_stacks: int = 1
    evolves_to: str | None = None
    # Simple numeric effect (M4). Keys: hp, coins, ball_speed_mult,
    # paddle_speed_mult, target_score_bonus, coins_per_point, etc.
    effect: dict = field(default_factory=dict)

    def applies_to_match(self) -> bool:
        return any(k in self.effect for k in ("ball_speed_mult", "paddle_speed_mult", "target_score_bonus"))


# --------------------------------------------------------------------------- registry
UPGRADES: dict[str, Upgrade] = {}


def register(u: Upgrade) -> Upgrade:
    UPGRADES[u.id] = u
    return u


# --------------------------------------------------------------------------- starter set (expanded to 40+ in M5)
register(Upgrade(
    id="wide_body", name="Wide Body", description="Taller paddle, easier to block shots.",
    rarity="common", tags=["paddle"], stackable=True, max_stacks=3,
    effect={"paddle_height": +24}))
register(Upgrade(
    id="featherweight", name="Featherweight", description="Paddle moves faster.",
    rarity="common", tags=["paddle"], stackable=True, max_stacks=2,
    effect={"paddle_speed_mult": +0.25}))
register(Upgrade(
    id="magnet_edge", name="Magnet Edge", description="Ball is gently pulled toward your paddle when close.",
    rarity="uncommon", tags=["paddle"], effect={"magnet": True}))
register(Upgrade(
    id="heavy_ball", name="Heavy Ball", description="Slower ball that pushes the opponent paddle.",
    rarity="uncommon", tags=["ball"], effect={"ball_speed_mult": -0.15}))
register(Upgrade(
    id="curveball", name="Curveball", description="Ball curves based on paddle motion.",
    rarity="rare", tags=["ball"], effect={"curve": True}))
register(Upgrade(
    id="multi_ball", name="Multi-Ball", description="Extra ball every 6 hits.",
    rarity="rare", tags=["ball"], stackable=True, max_stacks=2,
    effect={"multi_ball_every": 6}))
register(Upgrade(
    id="smash_plus", name="Overcharge", description="Every 5th hit is a guaranteed fast, steep shot.",
    rarity="uncommon", tags=["offense"], effect={"overcharge_every": 5}))
register(Upgrade(
    id="lifesteal", name="Lifesteal", description="Every 8 points scored heals 1 HP.",
    rarity="rare", tags=["defense"], effect={"lifesteal_every": 8}))
register(Upgrade(
    id="second_wind", name="Second Wind", description="Once per run, ignore a lost point.",
    rarity="rare", tags=["defense"], effect={"second_wind": 1}))
register(Upgrade(
    id="armor_plating", name="Armor Plating", description="The first conceded point each match is free.",
    rarity="uncommon", tags=["defense"], effect={"armor_plating": 1}))
register(Upgrade(
    id="pocket_change", name="Pocket Change", description="+1 coin per point scored.",
    rarity="common", tags=["economy"], effect={"coins_per_point": 1}))
register(Upgrade(
    id="interest", name="Interest", description="10%% of coins gained per match, capped at 25.",
    rarity="uncommon", tags=["economy"], effect={"interest": 0.10, "interest_cap": 25}))
register(Upgrade(
    id="bargain_hunter", name="Bargain Hunter", description="-20%% shop prices.",
    rarity="uncommon", tags=["economy"], effect={"shop_discount": 0.20}))
register(Upgrade(
    id="glass_cannon", name="Glass Cannon", description="Ball much faster, but -2 HP.",
    rarity="rare", tags=["cursed", "ball"], stackable=False,
    effect={"ball_speed_mult": +0.50, "hp_penalty": -2}))
register(Upgrade(
    id="blind_faith", name="Blind Faith", description="Ball hidden half the time, big coin gain.",
    rarity="rare", tags=["cursed", "ball"], effect={"blind_faith": True, "coins_per_point": +2}))


def get(uid: str) -> Upgrade | None:
    return UPGRADES.get(uid)


def all_upgrades() -> list[Upgrade]:
    return list(UPGRADES.values())
