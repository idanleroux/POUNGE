"""Upgrades — data-driven build crafting.

Each upgrade is a dataclass: id, name, description, rarity, tags, stackable,
max_stacks, evolves_to, stat_modifiers, hooks, run_effect.

* stat_modifiers: applied to the match's stat pipelines
  (paddle_speed, ball_speed) — see pongue/sim/stats.py.
* hooks: event-bus hook names (hit, score, conceded, serve, tick, ability,
  wall) — see pongue/content/upgrade_hooks.py.
* run_effect: run-level identifier applied by RunMachine
  (pocket_change, interest, second_wind, armor_plating, lifesteal, ...).

M4/M5: effects are applied by RunService / RunMachine. The full event-bus + stat
modifier pipeline lets upgrades compose without special-casing the sim.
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
    # Stat modifiers: [{"kind":"flat"/"percent","value":float,"stat":"paddle_speed"/"ball_speed"}]
    stat_modifiers: list[dict] = field(default_factory=list)
    # Event-bus hooks (names published by Match).
    hooks: list[str] = field(default_factory=list)
    # Run-level effect identifier (handled by RunMachine).
    run_effect: str | None = None

    def applies_to_match(self) -> bool:
        return bool(self.stat_modifiers or self.hooks)


# --------------------------------------------------------------------------- registry
UPGRADES: dict[str, Upgrade] = {}


def register(u: Upgrade) -> Upgrade:
    UPGRADES[u.id] = u
    return u


def get(uid: str) -> Upgrade | None:
    return UPGRADES.get(uid)


def all_upgrades() -> list[Upgrade]:
    return list(UPGRADES.values())


# --------------------------------------------------------------------------- helpers
def _sm(stat, kind="percent", value=0.0):
    return {"stat": stat, "kind": kind, "value": value}


# ===========================================================================
# PADDLE
# ===========================================================================
register(Upgrade(
    id="wide_body", name="Wide Body",
    description="Taller paddle, easier to block shots. Stacks up to 3 times.",
    rarity="common", tags=["paddle"], stackable=True, max_stacks=3,
    evolves_to="tower_body"))

register(Upgrade(
    id="featherweight", name="Featherweight",
    description="Paddle moves faster. Stacks up to 2 times.",
    rarity="common", tags=["paddle"], stackable=True, max_stacks=2,
    evolves_to="swift_wrist",
    stat_modifiers=[_sm("paddle_speed", "percent", 0.25)]))

register(Upgrade(
    id="magnet_edge", name="Magnet Edge",
    description="Ball is gently pulled toward your paddle when close.",
    rarity="uncommon", tags=["paddle"],
    hooks=["hit"]))

register(Upgrade(
    id="twin_paddles", name="Twin Paddles",
    description="A smaller mirrored second paddle zones with yours.",
    rarity="rare", tags=["paddle"],
    stat_modifiers=[_sm("paddle_speed", "percent", 0.10)]))

register(Upgrade(
    id="spring_loaded", name="Spring Loaded",
    description="Faster edge hits and quicker recovery.",
    rarity="uncommon", tags=["paddle"],
    stat_modifiers=[_sm("paddle_speed", "percent", 0.20)]))

register(Upgrade(
    id="shock_absorber", name="Shock Absorber",
    description="No ball speed-up for a few seconds after conceding.",
    rarity="rare", tags=["defense"],
    hooks=["conceded"]))

register(Upgrade(
    id="gravity_well", name="Gravity Well",
    description="Your hits tug the ball slightly toward your paddle.",
    rarity="rare", tags=["ball"],
    hooks=["hit"]))

# ===========================================================================
# BALL
# ===========================================================================
register(Upgrade(
    id="heavy_ball", name="Heavy Ball",
    description="Slower ball that pushes the opponent paddle.",
    rarity="uncommon", tags=["ball"],
    stat_modifiers=[_sm("ball_speed", "percent", -0.15)]))

register(Upgrade(
    id="curveball", name="Curveball",
    description="Ball curves based on your paddle motion.",
    rarity="rare", tags=["ball"],
    hooks=["hit"]))

register(Upgrade(
    id="multi_ball", name="Multi-Ball",
    description="Extra ball every 6 hits (mechanic: higher pace).",
    rarity="rare", tags=["ball"], stackable=True, max_stacks=2,
    stat_modifiers=[_sm("ball_speed", "percent", 0.10)]))

register(Upgrade(
    id="split_shot", name="Split Shot",
    description="Ball splits after midfield; one is a decoy (mechanic: pace).",
    rarity="rare", tags=["ball"],
    stat_modifiers=[_sm("ball_speed", "percent", 0.05)]))

register(Upgrade(
    id="phase_ball", name="Phase Ball",
    description="Passes through the first wall hit per point (mechanic: pace).",
    rarity="rare", tags=["ball"],
    stat_modifiers=[_sm("ball_speed", "percent", 0.10)]))

register(Upgrade(
    id="boomerang", name="Boomerang",
    description="Reverses once per point (mechanic: pace).",
    rarity="rare", tags=["ball"],
    stat_modifiers=[_sm("ball_speed", "percent", 0.05)]))

register(Upgrade(
    id="ricochet", name="Ricochet",
    description="Wall bounces add a little speed.",
    rarity="uncommon", tags=["ball"],
    hooks=["wall"]))

# ===========================================================================
# OFFENSE
# ===========================================================================
register(Upgrade(
    id="overcharge", name="Overcharge",
    description="Every 5th hit is a guaranteed fast, steep shot.",
    rarity="uncommon", tags=["offense"],
    hooks=["hit"]))

register(Upgrade(
    id="pierce", name="Pierce",
    description="Passes through the opponent paddle once per point.",
    rarity="legendary", tags=["offense"],
    stat_modifiers=[_sm("ball_speed", "percent", 0.20)]))

register(Upgrade(
    id="sniper", name="Sniper",
    description="Long rallies aim the next shot at the far edge.",
    rarity="rare", tags=["offense"],
    stat_modifiers=[_sm("ball_speed", "percent", 0.10)]))

register(Upgrade(
    id="two_for_one", name="Two for One",
    description="Fast-ball points count double (coins).",
    rarity="rare", tags=["offense", "economy"],
    run_effect="two_for_one"))

register(Upgrade(
    id="chain_lightning", name="Chain Lightning",
    description="Every 3rd consecutive hit shrinks the opponent paddle.",
    rarity="rare", tags=["synergy"],
    hooks=["hit"]))

register(Upgrade(
    id="overclock", name="Overclock",
    description="Higher speed cap; bonus coins at high speed.",
    rarity="rare", tags=["offense"],
    stat_modifiers=[_sm("ball_speed", "percent", 0.20)]))

register(Upgrade(
    id="adrenaline", name="Adrenaline",
    description="Paddle moves faster when rallies are long.",
    rarity="uncommon", tags=["offense"],
    stat_modifiers=[_sm("paddle_speed", "percent", 0.15)]))

register(Upgrade(
    id="keen_eye", name="Keen Eye",
    description="Slightly faster ball, sharper angles.",
    rarity="uncommon", tags=["offense"],
    stat_modifiers=[_sm("ball_speed", "percent", 0.10)]))

# ===========================================================================
# DEFENSE
# ===========================================================================
register(Upgrade(
    id="second_wind", name="Second Wind",
    description="Once per run, ignore a lost point.",
    rarity="rare", tags=["defense"],
    run_effect="second_wind"))

register(Upgrade(
    id="armor_plating", name="Armor Plating",
    description="The first conceded point each match is free.",
    rarity="uncommon", tags=["defense"],
    run_effect="armor_plating"))

register(Upgrade(
    id="mirror_shield", name="Mirror Shield",
    description="Ability: the back wall bounces the ball once per match.",
    rarity="rare", tags=["defense"],
    stat_modifiers=[_sm("ball_speed", "percent", 0.05)]))

register(Upgrade(
    id="time_dilation", name="Time Dilation",
    description="Ability: slow time briefly.",
    rarity="rare", tags=["defense"],
    stat_modifiers=[_sm("paddle_speed", "percent", 0.10)]))

register(Upgrade(
    id="lifesteal", name="Lifesteal",
    description="Every 8 points scored heals 1 HP.",
    rarity="rare", tags=["defense"],
    run_effect="lifesteal"))

register(Upgrade(
    id="brawler", name="Brawler",
    description="Ball speeds up faster on every paddle hit.",
    rarity="uncommon", tags=["offense"],
    stat_modifiers=[_sm("ball_speed", "percent", 0.10)]))

# ===========================================================================
# ECONOMY
# ===========================================================================
register(Upgrade(
    id="pocket_change", name="Pocket Change",
    description="+1 coin per point scored.",
    rarity="common", tags=["economy"],
    run_effect="pocket_change"))

register(Upgrade(
    id="interest", name="Interest",
    description="10%% of coins gained per match, capped at 25.",
    rarity="uncommon", tags=["economy"],
    run_effect="interest"))

register(Upgrade(
    id="bargain_hunter", name="Bargain Hunter",
    description="-20%% shop prices.",
    rarity="uncommon", tags=["economy"],
    run_effect="bargain_hunter"))

register(Upgrade(
    id="gambler", name="Gambler",
    description="Free rerolls, weirder offers.",
    rarity="rare", tags=["economy"],
    run_effect="gambler"))

register(Upgrade(
    id="greedy", name="Greedy",
    description="+1 coin per point scored (stacks with Pocket Change).",
    rarity="uncommon", tags=["economy"],
    run_effect="pocket_change"))

register(Upgrade(
    id="investor", name="Investor",
    description="Bonus interest on coins per match.",
    rarity="rare", tags=["economy"],
    run_effect="interest"))

# ===========================================================================
# CURSED / WEIRD
# ===========================================================================
register(Upgrade(
    id="glass_cannon", name="Glass Cannon",
    description="Ball much faster, but -2 HP.",
    rarity="rare", tags=["cursed", "ball"],
    stat_modifiers=[_sm("ball_speed", "percent", 0.50)],
    run_effect="glass_cannon"))

register(Upgrade(
    id="blind_faith", name="Blind Faith",
    description="Ball hidden half the time; big coin gain.",
    rarity="rare", tags=["cursed", "ball"],
    stat_modifiers=[_sm("ball_speed", "percent", 0.20)],
    run_effect="blind_faith"))

register(Upgrade(
    id="curse_of_weight", name="Curse of Weight",
    description="Ball is much slower; opponents punish slowness.",
    rarity="uncommon", tags=["cursed", "ball"],
    stat_modifiers=[_sm("ball_speed", "percent", -0.25)]))

register(Upgrade(
    id="echo", name="Echo",
    description="Last gained upgrade rarely triggers twice.",
    rarity="legendary", tags=["synergy"],
    stat_modifiers=[_sm("paddle_speed", "percent", 0.05)]))

register(Upgrade(
    id="pinball", name="Pinball Mode",
    description="Arena chaos; lower base HP, higher coin gain.",
    rarity="rare", tags=["weird"],
    stat_modifiers=[_sm("ball_speed", "percent", 0.10)]))

register(Upgrade(
    id="paddle_bomb", name="Paddle Bomb",
    description="Ability: drop a mine that stuns the opponent.",
    rarity="rare", tags=["weird"],
    stat_modifiers=[_sm("paddle_speed", "percent", 0.10)]))

# ===========================================================================
# EVOLVED VARIANTS (evolves_to targets)
# ===========================================================================
register(Upgrade(
    id="tower_body", name="Tower Body",
    description="Much taller paddle (evolved Wide Body).",
    rarity="uncommon", tags=["paddle"], stackable=True, max_stacks=2,
    stat_modifiers=[]))

register(Upgrade(
    id="swift_wrist", name="Swift Wrist",
    description="Paddle moves much faster (evolved Featherweight).",
    rarity="uncommon", tags=["paddle"],
    stat_modifiers=[_sm("paddle_speed", "percent", 0.40)]))

register(Upgrade(
    id="pull_gravity", name="Pull Gravity",
    description="Strong ball pull on your hits (evolved Magnet Edge).",
    rarity="rare", tags=["ball"],
    hooks=["hit"]))

register(Upgrade(
    id="wrecking_ball", name="Wrecking Ball",
    description="Heavy, crushing ball (evolved Heavy Ball).",
    rarity="rare", tags=["ball"],
    stat_modifiers=[_sm("ball_speed", "percent", -0.30)]))

register(Upgrade(
    id="spiral", name="Spiral",
    description="Pronounced curve based on paddle motion (evolved Curveball).",
    rarity="rare", tags=["ball"],
    hooks=["hit"]))

register(Upgrade(
    id="overload", name="Overload",
    description="Every 3rd hit is a guaranteed strong shot (evolved Overcharge).",
    rarity="rare", tags=["offense"],
    hooks=["hit"]))

register(Upgrade(
    id="dampening", name="Dampening",
    description="No speed-up for longer after conceding (evolved Shock Absorber).",
    rarity="rare", tags=["defense"],
    hooks=["conceded"]))

register(Upgrade(
    id="sanguine", name="Sanguine",
    description="Every 6 points scored heals 1 HP (evolved Lifesteal).",
    rarity="rare", tags=["defense"],
    run_effect="lifesteal"))

register(Upgrade(
    id="mint", name="Mint",
    description="+2 coins per point scored (evolved Pocket Change).",
    rarity="uncommon", tags=["economy"],
    run_effect="pocket_change"))

register(Upgrade(
    id="compound", name="Compound Interest",
    description="15%% of coins per match, capped at 40 (evolved Interest).",
    rarity="rare", tags=["economy"],
    run_effect="interest"))
