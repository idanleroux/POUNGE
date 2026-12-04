"""Service layer — business logic coordinated through repository interfaces.

Services never import Flask or SocketIO directly; they are pure orchestration on
top of the repository aggregate. This keeps them testable headlessly.
"""
from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Any

from ..repositories.base import Repositories
from ..run.map import generate_map
from ..run.state import RunMachine


def _new_id() -> str:
    return uuid.uuid4().hex


@dataclass
class GuestProfile:
    id: str
    settings: dict[str, Any]
    meta: dict[str, Any]


class ProfileService:
    def __init__(self, repos: Repositories) -> None:
        self.repos = repos

    def ensure_profile(self, profile_id: str | None = None) -> GuestProfile:
        pid = profile_id or _new_id()
        profile = self.repos.profile.get_or_create_profile(pid)
        return GuestProfile(
            id=profile.id,
            settings=dict(profile.settings or {}),
            meta=dict(profile.meta or {}),
        )

    def get_profile(self, profile_id: str) -> GuestProfile | None:
        profile = self.repos.profile.get_profile(profile_id)
        if profile is None:
            return None
        return GuestProfile(
            id=profile.id,
            settings=dict(profile.settings or {}),
            meta=dict(profile.meta or {}),
        )


@dataclass
class RunSummary:
    id: str
    status: str
    act: int
    node_index: int
    hp: int
    coins: int


class RunService:
    def __init__(self, repos: Repositories) -> None:
        self.repos = repos
        self.machine = RunMachine(repos)

    def create_run(
        self,
        profile_id: str | None,
        seed: str,
        loadout: str = "classic",
        ascension: int = 0,
        start_hp: int = 5,
    ) -> RunSummary:
        data = self.machine.create_run_dict(seed, loadout, ascension, start_hp)
        from ..models import Run

        run = Run(
            id=_new_id(),
            profile_id=profile_id,
            seed=data["seed"],
            status=data["status"],
            loadout=data["loadout"],
            ascension=data["ascension"],
            act=data["act"],
            node_index=data["node_index"],
            hp=data["hp"],
            coins=data["coins"],
            upgrades=data["upgrades"],
            map=data["map"],
            target_score=data["target_score"],
        )
        self.repos.run.create_run(run)
        return RunSummary(
            id=run.id,
            status=run.status,
            act=run.act,
            node_index=run.node_index,
            hp=run.hp,
            coins=run.coins,
        )

    def get_run(self, run_id: str) -> RunSummary | None:
        run = self.repos.run.get_run(run_id)
        if run is None:
            return None
        return RunSummary(
            id=run.id,
            status=run.status,
            act=run.act,
            node_index=run.node_index,
            hp=run.hp,
            coins=run.coins,
        )

    def advance_node(self, run_id: str, bot_skill: str = "medium") -> dict[str, Any]:
        """Advance the run by one node (resolving match nodes headlessly).

        Returns the node outcome plus an updated run summary. Persists the run.
        """
        run = self.repos.run.get_run(run_id)
        if run is None:
            return {"error": "run not found"}

        from ..sim.bot import Bot

        outcome = self.machine.advance_node(run, bot=Bot(skill=bot_skill))
        self.repos.run.save_run(run)

        outcome["run"] = RunSummary(
            id=run.id,
            status=run.status,
            act=run.act,
            node_index=run.node_index,
            hp=run.hp,
            coins=run.coins,
        )
        return outcome

    def list_runs(self, profile_id: str, limit: int = 50) -> list[RunSummary]:
        runs = self.repos.run.list_runs(profile_id, limit)
        return [RunSummary(
            id=r.id, status=r.status, act=r.act, node_index=r.node_index,
            hp=r.hp, coins=r.coins,
        ) for r in runs]


class MatchService:
    def __init__(self, repos: Repositories) -> None:
        self.repos = repos


class MetaService:
    def __init__(self, repos: Repositories) -> None:
        self.repos = repos
