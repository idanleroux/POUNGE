# Supabase Readiness (future infrastructure — NOT enabled)

PONGUE ships 100% offline with SQLite. Supabase scaffolding is present but
**disabled by default** (`SUPABASE_ENABLED=false`). When disabled, no Supabase
code path runs and no network calls are made to Supabase.

## Current scaffolding

- `config.py`: `SUPABASE_ENABLED`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET` (all env-driven).
- `pongue/repositories/supabase.py`: `SupabaseRepos` — a documented stub with
  full method signatures that raises `NotEnabledError`. Imports **no** network
  libraries at module import time.
- `pongue/repositories/__init__.py`: `build_repos()` picks `SqlRepos` unless
  `SUPABASE_ENABLED=true`.
- `pongue/models.py`: `SyncOutbox` model (local-first outbox for future cloud
  sync) + `SchemaVersion`.
- `pongue/web/sockets.py`, `pongue/web/pages.py`, `pongue/web/api.py` — health
  endpoint reports `supabase: "disabled"` when the flag is off.
- `tests/`: a test asserts no network calls happen when Supabase is disabled.

## Two future enablement paths

### 1. Postgres-only (recommended first step)

Point `DATABASE_URL` at a Supabase Postgres connection string:

```
DATABASE_URL=postgresql://postgres:password@db.<ref>.supabase.co:5432/postgres
SUPABASE_ENABLED=false
```

SQLAlchemy models work unchanged. Use SQLAlchemy's generic UUID/JSON types so
columns stay portable between SQLite and Postgres. Install a Postgres driver
(e.g. `psycopg[binary]`, listed in `requirements-supabase.txt` but not
required to run). No network calls to Supabase happen; only to your Postgres.

### 2. Full Supabase integration (future)

Enable `SUPABASE_ENABLED=true` and provide `SUPABASE_URL`/`SUPABASE_ANON_KEY`.
Then:

- Replace `SupabaseRepos` stub with a real client-backed implementation
  (supabase-py) in `pongue/repositories/supabase.py`.
- Auth: verify Supabase JWT in a stub `pongue/auth.py`, map to `Profile`.
- Cloud saves & leaderboards via the `SyncOutbox` outbox sync worker
  (future module `pongue/services/sync.py`, stubbed).
- Row Level Security policy examples and Postgres schema SQL live here
  (`docs/supabase.sql`, to be added).
- A future `services/sync.py` worker processes unsynced outbox rows.

Mark all of this clearly as **not enabled / future infrastructure**.

## Health check

`GET /healthz` (or `/admin/health`) returns JSON:

```json
{
  "status": "ok",
  "db": "sqlite",
  "supabase": "disabled"
}
```

When `SUPABASE_ENABLED=true` and wired, `supabase` reports `"enabled"`.

## Test

`tests/` includes an assertion that, with `SUPABASE_ENABLED=false` (the
default), importing and building repositories touches no network and
`SupabaseRepos` raises `NotEnabledError`.
