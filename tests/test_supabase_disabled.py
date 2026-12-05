"""Supabase-disabled guard tests — proves no network calls when disabled."""
from __future__ import annotations

from pongue.repositories import build_repos
from pongue.repositories.supabase import SupabaseRepos, NotEnabledError


def test_build_repos_defaults_to_sql():
    repos = build_repos(supabase_enabled=False)
    from pongue.repositories.sql import SqlRepos

    assert isinstance(repos, SqlRepos)


def test_supabase_repos_raises_when_disabled():
    repos = SupabaseRepos()
    # Every method must raise NotEnabledError; nothing touches the network.
    try:
        repos.profile.get_or_create_profile("x")
    except NotEnabledError:
        pass
    else:
        raise AssertionError("expected NotEnabledError")
    try:
        repos.run.create_run(None)
    except NotEnabledError:
        pass
    else:
        raise AssertionError("expected NotEnabledError")
    try:
        repos.match.create_match_record(None)
    except NotEnabledError:
        pass
    else:
        raise AssertionError("expected NotEnabledError")
