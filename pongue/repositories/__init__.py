"""Repository factory.

Picks the implementation based on config. With SUPABASE_ENABLED=false (the
default) it returns SqlRepos, so no Supabase code path ever runs and no network
calls happen.
"""
from __future__ import annotations

from .base import Repositories
from .sql import SqlRepos
from .supabase import SupabaseRepos


def build_repos(supabase_enabled: bool = False) -> Repositories:
    if supabase_enabled:
        return SupabaseRepos()
    return SqlRepos()
