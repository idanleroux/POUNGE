"""SQLAlchemy models for PONGUE.

All run state is server-authoritative and persisted here so a run can be
resumed after a refresh or server restart. Columns use SQLAlchemy generic types
(portable between SQLite and Postgres) to keep the future Supabase/Postgres
path change-free.
"""
from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .extensions import db

# Shared declarative base backed by SQLAlchemy's metadata so db.create_all()
# finds every table. Models inherit from this (== db.Model).
Base = db.Model


class Profile(Base):
    """A local guest profile tied to a signed Flask session cookie."""

    __tablename__ = "profile"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    display_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )
    settings: Mapped[dict[str, Any]] = mapped_column(
        db.JSON, default=dict, nullable=False
    )  # sound, volume, reduce_motion, colorblind, paddle/ball colors
    meta: Mapped[dict[str, Any]] = mapped_column(
        db.JSON, default=dict, nullable=False
    )  # shards, unlocks, ascension, codex flags

    runs: Mapped[list["Run"]] = relationship(
        "Run", back_populates="profile", cascade="all, delete-orphan"
    )
    stats: Mapped["Stat"] = relationship(
        "Stat", back_populates="profile", uselist=False, cascade="all, delete-orphan"
    )
    leaderboard_entries: Mapped[list["LeaderboardEntry"]] = relationship(
        "LeaderboardEntry", back_populates="profile", cascade="all, delete-orphan"
    )


class Run(Base):
    """A single roguelike run, persisted server-side."""

    __tablename__ = "run"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    profile_id: Mapped[str | None] = mapped_column(
        String(64), ForeignKey("profile.id"), nullable=True, index=True
    )
    seed: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="active"
    )  # active/won/lost/abandoned
    loadout: Mapped[str] = mapped_column(String(40), nullable=False, default="classic")
    ascension: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    target_score: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    act: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    node_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    hp: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    coins: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    upgrades: Mapped[dict[str, Any]] = mapped_column(
        db.JSON, default=dict, nullable=False
    )  # {upgrade_id: stacks}
    map: Mapped[dict[str, Any]] = mapped_column(
        db.JSON, default=dict, nullable=False
    )  # generated map + node outcomes
    rng_state: Mapped[dict[str, Any] | None] = mapped_column(
        db.JSON, nullable=True
    )  # seeded roll state for anti-scum
    started_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )
    ended_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    profile: Mapped["Profile"] = relationship("Profile", back_populates="runs")
    match_records: Mapped[list["MatchRecord"]] = relationship(
        "MatchRecord", back_populates="run", cascade="all, delete-orphan"
    )


class MatchRecord(Base):
    """Result of one match/node within a run."""

    __tablename__ = "match_record"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    run_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("run.id"), nullable=False, index=True
    )
    node_id: Mapped[str] = mapped_column(String(64), nullable=False)
    opponent: Mapped[str] = mapped_column(String(80), nullable=False)
    modifiers: Mapped[dict[str, Any]] = mapped_column(
        db.JSON, default=dict, nullable=False
    )
    result: Mapped[str | None] = mapped_column(String(20), nullable=True)  # win/loss
    score: Mapped[str] = mapped_column(String(20), nullable=True)  # e.g. "5-2"
    duration_s: Mapped[float | None] = mapped_column(Integer, nullable=True)
    longest_rally: Mapped[int | None] = mapped_column(Integer, nullable=True)
    seed: Mapped[str] = mapped_column(String(64), nullable=False)
    input_log: Mapped[str | None] = mapped_column(Text, nullable=True)  # for replays

    run: Mapped["Run"] = relationship("Run", back_populates="match_records")


class Stat(Base):
    """Profile-level aggregates."""

    __tablename__ = "stat"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    profile_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("profile.id"), nullable=False, unique=True
    )
    wins: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    losses: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    best_run: Mapped[int] = mapped_column(Integer, default=0, nullable=False)  # nodes cleared
    fastest_win_s: Mapped[int | None] = mapped_column(Integer, nullable=True)
    total_points: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    longest_rally: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
        nullable=False,
    )

    profile: Mapped["Profile"] = relationship("Profile", back_populates="stats")


class LeaderboardEntry(Base):
    """Local leaderboard (cloud later via Supabase)."""

    __tablename__ = "leaderboard_entry"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    profile_id: Mapped[str | None] = mapped_column(
        String(64), ForeignKey("profile.id"), nullable=True, index=True
    )
    seed: Mapped[str] = mapped_column(String(64), nullable=False)
    score: Mapped[int] = mapped_column(Integer, nullable=False)
    ascension: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    loadout: Mapped[str] = mapped_column(String(40), nullable=False, default="classic")
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )

    profile: Mapped["Profile"] = relationship("Profile", back_populates="leaderboard_entries")


class SyncOutbox(Base):
    """Local-first outbox recording changes for future cloud sync.

    Written to but never processed while Supabase is disabled.
    """

    __tablename__ = "sync_outbox"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    table: Mapped[str] = mapped_column(String(60), nullable=False)
    record_id: Mapped[str] = mapped_column(String(64), nullable=False)
    op: Mapped[str] = mapped_column(String(20), nullable=False)  # insert/update/delete
    payload: Mapped[dict[str, Any]] = mapped_column(db.JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )
    synced_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class SchemaVersion(Base):
    """Simple hand-written schema versioning."""

    __tablename__ = "schema_version"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    applied_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )
