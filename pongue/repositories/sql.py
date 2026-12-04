"""SQLAlchemy repository implementation (default, fully functional).

Uses the SQLAlchemy models defined in pongue/models.py. Works with SQLite by
default and any DATABASE_URL (incl. Postgres) with no code changes.
"""
from __future__ import annotations

from typing import Any

from ..extensions import db
from ..models import (
    LeaderboardEntry,
    MatchRecord,
    Profile,
    Run,
    Stat,
    SyncOutbox,
    SchemaVersion,
)
from .base import (
    LeaderboardRepo,
    MatchRepo,
    NotEnabledError,
    ProfileRepo,
    Repositories,
    RunRepo,
    SchemaRepo,
    StatsRepo,
    SyncOutboxRepo,
)


def _now_iso() -> str:
    from datetime import datetime

    return datetime.utcnow().isoformat()


class SqlProfileRepo(ProfileRepo):
    def get_or_create_profile(self, profile_id: str) -> Profile:
        profile = db.session.get(Profile, profile_id)
        if profile is None:
            profile = Profile(id=profile_id, settings={}, meta={})
            db.session.add(profile)
            db.session.commit()
        return profile

    def get_profile(self, profile_id: str) -> Profile | None:
        return db.session.get(Profile, profile_id)

    def save_profile(self, profile: Profile) -> None:
        db.session.add(profile)
        db.session.commit()


class SqlRunRepo(RunRepo):
    def get_run(self, run_id: str) -> Run | None:
        return db.session.get(Run, run_id)

    def create_run(self, run: Run) -> None:
        db.session.add(run)
        db.session.commit()

    def save_run(self, run: Run) -> None:
        db.session.add(run)
        db.session.commit()

    def list_runs(self, profile_id: str, limit: int = 50) -> list[Run]:
        return (
            db.session.query(Run)
            .filter_by(profile_id=profile_id)
            .order_by(Run.started_at.desc())
            .limit(limit)
            .all()
        )


class SqlMatchRepo(MatchRepo):
    def get_match_record(self, record_id: str) -> MatchRecord | None:
        return db.session.get(MatchRecord, record_id)

    def create_match_record(self, record: MatchRecord) -> None:
        db.session.add(record)
        db.session.commit()

    def save_match_record(self, record: MatchRecord) -> None:
        db.session.add(record)
        db.session.commit()


class SqlStatsRepo(StatsRepo):
    def get_stats(self, profile_id: str) -> Stat | None:
        return db.session.query(Stat).filter_by(profile_id=profile_id).first()

    def save_stats(self, stats: Stat) -> None:
        db.session.add(stats)
        db.session.commit()


class SqlLeaderboardRepo(LeaderboardRepo):
    def add_entry(self, entry: LeaderboardEntry) -> None:
        db.session.add(entry)
        db.session.commit()

    def top(self, limit: int = 50) -> list[LeaderboardEntry]:
        return (
            db.session.query(LeaderboardEntry)
            .order_by(LeaderboardEntry.score.desc())
            .limit(limit)
            .all()
        )


class SqlSyncOutboxRepo(SyncOutboxRepo):
    def record(self, table: str, record_id: str, op: str, payload: dict) -> None:
        entry = SyncOutbox(
            table=table, record_id=record_id, op=op, payload=payload
        )
        db.session.add(entry)
        db.session.commit()

    def unsynced(self, limit: int = 100) -> list[SyncOutbox]:
        return (
            db.session.query(SyncOutbox)
            .filter_by(synced_at=None)
            .order_by(SyncOutbox.created_at.asc())
            .limit(limit)
            .all()
        )

    def mark_synced(self, record_id: int) -> None:
        entry = db.session.get(SyncOutbox, record_id)
        if entry is not None:
            entry.synced_at = __import__("datetime").datetime.utcnow()
            db.session.commit()


class SqlSchemaRepo(SchemaRepo):
    def get_version(self) -> int:
        row = db.session.query(SchemaVersion).order_by(SchemaVersion.id.desc()).first()
        return row.version if row else 0

    def set_version(self, version: int) -> None:
        row = SchemaVersion(version=version)
        db.session.add(row)
        db.session.commit()


class SqlRepos(Repositories):
    def __init__(self) -> None:
        self.profile = SqlProfileRepo()
        self.run = SqlRunRepo()
        self.match = SqlMatchRepo()
        self.stats = SqlStatsRepo()
        self.leaderboard = SqlLeaderboardRepo()
        self.outbox = SqlSyncOutboxRepo()
        self.schema = SqlSchemaRepo()

    def init_db(self) -> None:
        # Models are registered with db; create_all handled by the app factory.
        current = self.schema.get_version()
        if current < 1:
            self.schema.set_version(1)
