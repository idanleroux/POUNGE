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

        if ntype in (MATCH, ELITE, BOSS):
            outcome.update(self._resolve_match(run, node, bot, run.upgrades))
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

        # --- HP: conceded points, with defense run-effects ---
        conceded = opponent_points
        # Armor Plating: the first conceded point each match is free.
        if conceded > 0 and self._stacks(run, "armor_plating") > 0:
            upg = run.upgrades.setdefault("armor_plating", {})
            if not upg.get("used"):
                conceded -= 1
                upg["used"] = True
        # Second Wind: once per run, ignore a lost point.
        if conceded > 0 and self._stacks(run, "second_wind") > 0:
            upg = run.upgrades.setdefault("second_wind", {})
            if not upg.get("used"):
                conceded -= 1
                upg["used"] = True
        run.hp = max(0, run.hp - conceded)

        # Lifesteal / Sanguine: heal 1 HP per N points scored (capped at 5).
        lifesteal_stacks = self._stacks(run, "lifesteal")
        if lifesteal_stacks > 0:
            every = 6 if self._has(run, "sanguine") else 8
            run.hp = min(5, run.hp + player_points // every)

        # --- Coins: base + per point + win bonus + economy run-effects ---
        coins = 10 + player_points * 2 + (25 if won else 0)
        pc = self._stacks(run, "pocket_change")  # pocket_change + greedy both key here
        coins += player_points * pc
        if self._stacks(run, "interest") > 0:
            rate = float(get_upgrade("interest").effect.get("rate", 0.10))
            cap = float(get_upgrade("interest").effect.get("cap", 25))
            coins += min(int(coins * rate), int(cap))
        if self._stacks(run, "two_for_one") > 0:
            coins += player_points * 2
        if self._stacks(run, "blind_faith") > 0:
            coins += player_points * 2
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

    def _resolve_match(self, run, node, bot, upgrades):
        node_seed = node.get("node_seed", self.rng.randint(0, 2**31 - 1))
        ntype = node["type"]
        if ntype == BOSS:
            target_score = 9
        elif ntype == ELITE:
            target_score = 7
        else:
            target_score = run.target_score
        # Opponent personality + custom paddle size.
        from ..content.opponents import make_ai, ARCHETYPES

        ai = make_ai(node.get("opponent"))
        opp_paddle_h = None
        arch = ARCHETYPES.get(ai.personality)
        if arch is not None and arch.paddle_height is not None:
            opp_paddle_h = arch.paddle_height
        match = Match(seed=node_seed, target_score=target_score, start_hp=run.hp,
                      upgrades=upgrades, ai=ai, opponent_paddle_h=opp_paddle_h)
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
        """Offer 3 upgrades; the bot/player picks one (auto-pick first here)."""
        options = self.pick_reward(run)
        if not options:
            return {"reward": True, "skipped": True}
        # Bot auto-picks the first option; a real player chooses via the web UI.
        chosen = options[0]
        self.apply_reward(run, chosen.id)
        return {"reward": True, "chosen": chosen.id, "options": [o.id for o in options]}

    def pick_reward(self, run):
        """Weighted 1-of-3 upgrade offer: no duplicate non-stackables, never all
        useless, always commons-weighted."""
        owned = set((run.upgrades or {}).keys())
        pool = [u for u in all_upgrades() if u.stackable or u.id not in owned]
        if not pool:
            return []
        commons = [u for u in pool if u.rarity == "common"]
        others = [u for u in pool if u.rarity != "common"]
        opts = []
        opts.extend(self.rng.sample(commons, min(2, len(commons))))
        opts.extend(self.rng.sample(others, min(1, len(others))))
        seen, deduped = set(), []
        for o in opts:
            if o.id not in seen:
                seen.add(o.id)
                deduped.append(o)
        while len(deduped) < 3:
            added = False
            for o in pool:
                if o.id not in seen:
                    seen.add(o.id)
                    deduped.append(o)
                    added = True
                    break
            if not added:
                break
        return deduped[:3]

    def apply_reward(self, run, uid: str) -> dict:
        """Add an upgrade to the run and run its one-time acquire effects."""
        upg = get(uid)
        if upg is None:
            return {"applied": False, "uid": uid}
        data = run.upgrades.setdefault(uid, {"stacks": 0})
        if upg.stackable and data["stacks"] < upg.max_stacks:
            data["stacks"] += 1
        elif not upg.stackable:
            data["stacks"] = 1
        self.apply_acquire_effects(run, uid)
        return {"applied": True, "uid": uid, "stacks": data["stacks"], "name": upg.name}


    # ------------------------------------------------------------------ helpers
    def _stacks(self, run, uid: str) -> int:
        data = (run.upgrades or {}).get(uid)
        if isinstance(data, dict):
            return int(data.get("stacks", 1))
        return 1 if data else 0

    def _has(self, run, uid: str) -> bool:
        return (run.upgrades or {}).get(uid) is not None

    def apply_acquire_effects(self, run, uid: str) -> None:
        """Run one-time effects when an upgrade is added to a run."""
        if uid == "glass_cannon":
            run.hp = max(0, run.hp - 2)
