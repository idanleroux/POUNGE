"""Repository interfaces and implementations.

Services depend ONLY on these abstract interfaces (in base.py). The default
implementation is SqlRepos (SQLAlchemy). SupabaseRepos is a documented stub that
raises NotEnabledError and imports no network libraries at module import time.
A factory in services/ picks the implementation from config.
"""
from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any


class NotEnabledError(RuntimeError):
    """Raised by the Supabase repository stub when Supabase is disabled."""


class ProfileRepo(ABC):
    @abstractmethod
    def get_or_create_profile(self, profile_id: str) -> Any:  # pragma: no cover
        ...

    @abstractmethod
    def get_profile(self, profile_id: str) -> Any | None:  # pragma: no cover
        ...

    @abstractmethod
    def save_profile(self, profile: Any) -> None:  # pragma: no cover
        ...


class RunRepo(ABC):
    @abstractmethod
    def get_run(self, run_id: str) -> Any | None:  # pragma: no cover
        ...

    @abstractmethod
    def create_run(self, run: Any) -> None:  # pragma: no cover
        ...

    @abstractmethod
    def save_run(self, run: Any) -> None:  # pragma: no cover
        ...

    @abstractmethod
    def list_runs(self, profile_id: str, limit: int = 50) -> list[Any]:  # pragma: no cover
        ...


class MatchRepo(ABC):
    @abstractmethod
    def get_match_record(self, record_id: str) -> Any | None:  # pragma: no cover
        ...

    @abstractmethod
    def create_match_record(self, record: Any) -> None:  # pragma: no cover
        ...

    @abstractmethod
    def save_match_record(self, record: Any) -> None:  # pragma: no cover
        ...


class StatsRepo(ABC):
    @abstractmethod
    def get_stats(self, profile_id: str) -> Any | None:  # pragma: no cover
        ...

    @abstractmethod
    def save_stats(self, stats: Any) -> None:  # pragma: no cover
        ...


class LeaderboardRepo(ABC):
    @abstractmethod
    def add_entry(self, entry: Any) -> None:  # pragma: no cover
        ...

    @abstractmethod
    def top(self, limit: int = 50) -> list[Any]:  # pragma: no cover
        ...


class SyncOutboxRepo(ABC):
    @abstractmethod
    def record(self, table: str, record_id: str, op: str, payload: dict) -> None:  # pragma: no cover
        ...

    @abstractmethod
    def unsynced(self, limit: int = 100) -> list[Any]:  # pragma: no cover
        ...

    @abstractmethod
    def mark_synced(self, record_id: int) -> None:  # pragma: no cover
        ...


class SchemaRepo(ABC):
    @abstractmethod
    def get_version(self) -> int:  # pragma: no cover
        ...

    @abstractmethod
    def set_version(self, version: int) -> None:  # pragma: no cover
        ...


class Repositories(ABC):
    """Aggregate repository root accessed by services."""

    profile: ProfileRepo
    run: RunRepo
    match: MatchRepo
    stats: StatsRepo
    leaderboard: LeaderboardRepo
    outbox: SyncOutboxRepo
    schema: SchemaRepo

    @abstractmethod
    def init_db(self) -> None:  # pragma: no cover
        ...
