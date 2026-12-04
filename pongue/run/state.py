"""Run state machine — pure logic for advancing a run node by node.

Mutates a `Run` model instance and returns an outcome dict. The caller
(RunService) persists. Match nodes are resolved headlessly with a Bot.
"""
from __future__ import annotations

import random
import uuid
from typing import Any

from ..content.upgrades import get as get_upgrade
from ..sim.bot import Bot
from ..sim.match import Match
from ..run.map import generate_map, BOSS, ELITE, MATCH, SHOP, REST, EVENT
from .. import models  # noqa: E402  (models does not import run)

REWARD = "reward"

NODES_PER_ACT = 4
NUM_ACTS = 3
NUM_NODES = NODES_PER_ACT * NUM_ACTS


class RunMachine:
    def __init__(self, repos=None, rng: random.Random | None = None) -> None:
        self.repos = repos
        self.rng = rng if rng is not None else random.Random()

    # ------------------------------------------------------------------ create
    def create_run_dict(self, seed: str, loadout: str = "classic",
                        ascension: int = 0, start_hp: int = 5) -> dict[str, Any]:
        nodes = generate_map(seed)
        return {
            "seed": str(seed),
            "loadout": loadout,
            "ascension": int(ascension),
            "act": 1,
            "node_index": 0,
            "hp": int(start_hp),
            "coins": 0,
            "status": "active",
            "upgrades": {},
            "target_score": 5,
            "map": {"nodes": nodes, "outcomes": {}},
        }

    # ------------------------------------------------------------------ advance
    def advance_node(self, run, bot: Bot | None = None) -> dict[str, Any]:
        """Process the current node of ``run`` and advance to the next.

        Mutates ``run`` (hp, coins, upgrades, status, act, node_index, map).
        Returns an outcome dict describing what happened.
        """
        if run.status != "active":
            return {"node": run.node_index, "status": run.status, "skipped": True}

        bot = bot or Bot(skill="medium")
        nodes = (run.map or {}).get("nodes", [])
        node = next((n for n in nodes if n["index"] == run.node_index), None)
        if node is None:
            run.status = "won"
            return {"node": run.node_index, "status": "won"}

        ntype = node["type"]
        outcome: dict[str, Any] = {
            "node": run.node_index, "type": ntype,
            "act": run.act, "hp_before": run.hp, "coins_before": run.coins,
        }

        ball_mult, paddle_mult = self._loadout_multipliers(run)

        if ntype in (MATCH, ELITE, BOSS):
            outcome.update(self._resolve_match(run, node, bot, ball_mult, paddle_mult))
        elif ntype == SHOP:
            outcome.update(self._shop(run))
        elif ntype == REST:
            outcome.update(self._rest(run))
        elif ntype == EVENT:
            outcome.update(self._event(run))
        elif ntype == REWARD:
            outcome.update(self._reward(run))
        else:
            outcome.update({"note": f"unknown node type {ntype}"})

        # Persist node outcome in the map (anti-scum: seeded, stored).
        outcomes = run.map.setdefault("outcomes", {})
        outcomes[str(run.node_index)] = outcome

        self._finalize_node(run, node, outcome)
        return outcome

    def _finalize_node(self, run, node, outcome: dict[str, Any]) -> None:
        """Game-over / victory checks and advancement to the next node."""
        ntype = node["type"]
        if run.hp <= 0:
            run.status = "lost"
        elif run.node_index >= NUM_NODES - 1 and run.status == "active":
            if ntype in (MATCH, ELITE, BOSS) and outcome.get("won"):
                run.status = "won"

        # Advance to next node unless the run ended.
        if run.status == "active":
            run.node_index += 1
            run.act = run.node_index // NODES_PER_ACT + 1
            outcome["next_node"] = run.node_index
            outcome["next_act"] = run.act

        outcome["hp"] = run.hp
        outcome["coins"] = run.coins
        outcome["status"] = run.status


    # ------------------------------------------------------------------ match result application
    def apply_match_result(self, run, node, snapshot: dict[str, Any]) -> dict[str, Any]:
        """Apply a finished match snapshot to ``run`` (hp, coins, record).

        Used both after a headless bot match and after a real-time web match.
        Does not advance the node; callers handle advancement.
        """
        won = snapshot.get("winner") == "player"
        scores = snapshot.get("scores", [0, 0])
        opponent_points = int(scores[1])
        player_points = int(scores[0])

        # Each conceded point costs 1 HP.
        run.hp = max(0, run.hp - opponent_points)

        # Coins: base + per point + win bonus + economy upgrades.
        coins = 10 + player_points * 2 + (25 if won else 0)
        stacks = self._stacks(run, "pocket_change")
        coins += player_points * stacks
        if self._stacks(run, "interest") > 0:
            rate = float(get_upgrade("interest").effect.get("rate", 0.10))
            cap = float(get_upgrade("interest").effect.get("cap", 25))
            coins += min(int(coins * rate), int(cap))
        run.coins = int(run.coins) + int(coins)

        record_id = None
        if self.repos is not None:
            node_seed = node.get("node_seed", self.rng.randint(0, 2**31 - 1))
            record = models.MatchRecord(
                id=uuid.uuid4().hex,
                run_id=run.id,
                node_id=node["id"],
                opponent=node.get("opponent", "AI"),
                modifiers={},
                result="win" if won else "loss",
                score=f"{player_points}-{opponent_points}",
                duration_s=int(snapshot.get("t", 0)),
                longest_rally=None,
                seed=str(node_seed),
                input_log=None,
            )
            self.repos.match.create_match_record(record)
            record_id = record.id

        return {
            "won": won,
            "opponent_points": opponent_points,
            "player_points": player_points,
            "coins_awarded": int(coins),
            "hp_after": run.hp,
            "match_record_id": record_id,
            "duration_s": int(snapshot.get("t", 0)),
        }

    def _resolve_match(self, run, node, bot, ball_mult, paddle_mult):
        node_seed = node.get("node_seed", self.rng.randint(0, 2**31 - 1))
        target_score = 7 if node["type"] == ELITE else run.target_score
        match = Match(seed=node_seed, target_score=target_score, start_hp=run.hp,
                      ball_speed_mult=ball_mult, paddle_speed_mult=paddle_mult)
        snap = bot.play(match)
        return self.apply_match_result(run, node, snap)


    # ------------------------------------------------------------------ shop / rest / event / reward
    def _shop(self, run):
        # M4/M5: real shop with pricing and purchasable upgrades.
        return {"shop": True, "note": "shop UI wired in M4/M5; auto-skipping for now"}

    def _rest(self, run):
        run.hp = min(run.hp + 2, 5)
        return {"rest": True, "healed": 2, "hp_after": run.hp}

    def _event(self, run):
        # M4: event choices with risky outcomes.
        return {"event": True, "note": "event choices wired in M4; auto-skipping for now"}

    def _reward(self, run):
        # M5: real 1-of-3 upgrade picker.
        return {"reward": True, "note": "reward picker wired in M5; auto-skipping for now"}

    # ------------------------------------------------------------------ helpers
    def _stacks(self, run, uid: str) -> int:
        data = (run.upgrades or {}).get(uid)
        if isinstance(data, dict):
            return int(data.get("stacks", 1))
        return 1 if data else 0

    def _loadout_multipliers(self, run):
        ball_mult = 1.0
        paddle_mult = 1.0
        for uid, data in (run.upgrades or {}).items():
            stacks = self._stacks(run, uid)
            upg = get_upgrade(uid)
            if upg is None:
                continue
            eff = upg.effect
            if "ball_speed_mult" in eff:
                ball_mult += eff["ball_speed_mult"] * stacks
            if "paddle_speed_mult" in eff:
                paddle_mult += eff["paddle_speed_mult"] * stacks
        return max(0.2, ball_mult), max(0.5, paddle_mult)
