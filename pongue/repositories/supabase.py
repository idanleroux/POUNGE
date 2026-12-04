"""Supabase repository stub (future infrastructure, DISABLED).

This module exists to document and scaffold the eventual Supabase integration,
but it imports NO network libraries at module import time and every method
raises NotEnabledError while Supabase is disabled. The game works 100% offline
with SQLite and the SqlRepos implementation.

See docs/supabase.md for the two future enablement paths:
  1. Postgres-only: point DATABASE_URL at a Supabase Postgres connection string.
  2. Full integration: Auth, cloud saves, leaderboards via an outbox sync worker.
"""
from __future__ import annotations

from typing import Any

from ..models import (
    LeaderboardEntry,
    MatchRecord,
    Profile,
    Run,
    Stat,
    SyncOutbox,
)
from .base import (
    LeaderboardRepo,
    MatchRepo,
    NotEnabledError,
    ProfileRepo,
    Repositories,
    RunRepo,
    StatsRepo,
    SyncOutboxRepo,
)


def _require_enabled() -> None:
    raise NotEnabledError(
        "Supabase repository is disabled. Set SUPABASE_ENABLED=true and provide "
        "SUPABASE_URL/SUPABASE_ANON_KEY to enable (see docs/supabase.md). "
        "The game works offline with SQLite (SqlRepos) without this."
    )


class SupabaseProfileRepo(ProfileRepo):
    def get_or_create_profile(self, profile_id: str) -> Any:
        _require_enabled()

    def get_profile(self, profile_id: str) -> Any:
        _require_enabled()

    def save_profile(self, profile: Any) -> None:
        _require_enabled()


class SupabaseRunRepo(RunRepo):
    def get_run(self, run_id: str) -> Any:
        _require_enabled()

    def create_run(self, run: Any) -> None:
        _require_enabled()

    def save_run(self, run: Any) -> None:
        _require_enabled()

    def list_runs(self, profile_id: str, limit: int = 50) -> list[Any]:
        _require_enabled()


class SupabaseMatchRepo(MatchRepo):
    def get_match_record(self, record_id: str) -> Any:
        _require_enabled()

    def create_match_record(self, record: Any) -> None:
        _require_enabled()

    def save_match_record(self, record: Any) -> None:
        _require_enabled()


class SupabaseStatsRepo(StatsRepo):
    def get_stats(self, profile_id: str) -> Any:
        _require_enabled()

    def save_stats(self, stats: Any) -> None:
        _require_enabled()


class SupabaseLeaderboardRepo(LeaderboardRepo):
    def add_entry(self, entry: LeaderboardEntry) -> None:
        _require_enabled()

    def top(self, limit: int = 50) -> list[Any]:
        _require_enabled()


class SupabaseSyncOutboxRepo(SyncOutboxRepo):
    def record(self, table: str, record_id: str, op: str, payload: dict) -> None:
        _require_enabled()

    def unsynced(self, limit: int = 100) -> list[Any]:
        _require_enabled()

    def mark_synced(self, record_id: int) -> None:
        _require_enabled()


class SupabaseRepos(Repositories):
    def __init__(self) -> None:
        self.profile = SupabaseProfileRepo()
        self.run = SupabaseRunRepo()
        self.match = SupabaseMatchRepo()
        self.stats = SupabaseStatsRepo()
        self.leaderboard = SupabaseLeaderboardRepo()
        self.outbox = SupabaseSyncOutboxRepo()
        # schema not stubbed: Supabase path manages its own migrations.

    def init_db(self) -> None:
        _require_enabled()
