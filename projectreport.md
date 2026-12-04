# PONGUE — projectreport.md

## 1. Summary

**What:** PONGUE — a single-player Pong roguelike built with Flask / Python. All
game logic lives in pure Python (`pongue/sim/`); the browser hosts a thin JS
client that only draws state and forwards input. Runs are 12 nodes (3 acts,
3 bosses) with upgrades, HP carry-over, coins, and DB persistence so a run can
be resumed after refresh/restart.

**How to run:**
```
pip install -r requirements.txt
python run.py
# then open http://localhost:5000
```
Set `PONGUE_BIND_ALL=1` to serve on `0.0.0.0` for LAN/phone play.

**Status:** M1 Foundation, M2 Core Sim, and M3 Real-Time Web Match complete.
`python run.py` serves the title page, health reports `db: sqlite, status: ok,
supabase: disabled`, the pure-Python sim (120 Hz fixed timestep, swept
collisions, deterministic snapshots) passes 17 tests, and the SocketIO match
manager emits snapshots to the thin JS client (round-trip verified via test
client). All tests pass (19). M4 Run Skeleton in progress.

## 2. Decision Log

| Date | Decision | Alternatives considered | Reason |
|------|----------|------------------------|--------|
| 2026-12-04 | Project layout per plan section 2; Flask app factory + SocketIO threading + simple-websocket | eventlet/gevent async mode | Threading is pure Python, installs on Termux, no compilation |
| 2026-12-04 | SQLAlchemy + SQLite default; generic column types; `DATABASE_URL` env override | Raw sqlite3, Postgres only | Plan-fixed; portable to Supabase Postgres later with no code changes |
| 2026-12-04 | Repository layer with `SqlRepos` default + `SupabaseRepos` stub raising `NotEnabledError` | Fully implementing Supabase now | Game must work 100% offline; Supabase is future/not enabled |
| 2026-12-04 | Auto-create DB tables on first run in app factory (`db.create_all()`) | Requiring a separate `init-db` step | `python run.py` should just work offline (M1 acceptance) |
| 2026-12-04 | `text("SELECT 1")` health check inside pages blueprint; removed duplicate from app factory | Keeping health only in app factory | Single source of truth for `/healthz` + `/admin/health` |
| 2026-12-04 | Guest profile tied to signed Flask session cookie; no auth yet | Flask-Login, full accounts | Plan-fixed; accounts are a future/Supabase concern (stub only) |
| 2026-12-04 | Models inherit from `Base = db.Model` (not a standalone DeclarativeBase) | Separate base + `db.create_all()` | `db.create_all()` wouldn't see tables on a separate metadata |
| 2026-12-04 | Tests use a file-based temp SQLite DB (not `:memory:`) | `:memory:` SQLite | In-memory SQLite gives a fresh empty DB per connection; tables created by `create_all()` were invisible to the test client |
| 2026-12-04 | Match serve countdown: `return` after `_start_rally()` so velocity isn't zeroed | Letting the code below reset velocity | Bug fix: rally launch velocity was immediately wiped |
| 2026-12-04 | Player paddle collides when ball moves toward it; opponent when moving right | Mixed-up flags caused player paddle to miss left-moving balls | Bug fix: corrected paddle-collision direction flags |
| 2026-12-04 | Rally failsafe may briefly exceed the normal speed cap to break endless rallies | Hard cap at MAX_SPEED | Prevents a softlock between two perfect paddles |
| 2026-12-04 | Vendored socket.io-client 4.7.2 into `static/js/vendor/` | CDN load | Flask-SocketIO 5.x doesn't auto-serve the client JS; vendoring keeps LAN/offline play working |

## 3. Architecture notes

- `pongue/__init__.py` — `create_app()` factory; registers blueprints, extensions, health endpoint, auto-creates tables.
- `pongue/extensions.py` — `db` (SQLAlchemy) + `socketio` (threading async mode).
- `pongue/models.py` — Profile, Run, MatchRecord, Stat, LeaderboardEntry, SyncOutbox, SchemaVersion.
- `pongue/repositories/base.py` — abstract interfaces + `NotEnabledError`.
- `pongue/repositories/sql.py` — `SqlRepos` (fully functional, SQLAlchemy).
- `pongue/repositories/supabase.py` — `SupabaseRepos` stub (disabled, no network imports).
- `pongue/repositories/__init__.py` — `build_repos()` factory keyed on `SUPABASE_ENABLED`.
- `pongue/services/__init__.py` — ProfileService, RunService, MatchService, MetaService (repository-driven).
- `pongue/web/pages.py` — Jinja2 server-rendered screens (title, new-run, map, match, shop/reward/rest/event, vault/codex/stats/settings/help).
- `pongue/web/api.py` — JSON endpoints (/api/healthz, /api/profile).
- `pongue/web/sockets.py` — SocketIO handler placeholder (real wiring in M3).
- `pongue/sim/` — pure Python simulation (M2): no Flask imports.
- `static/js/client.js` — thin canvas renderer + input forwarder (stub in M1, real in M3).
- `static/js/audio.js` — procedural WebAudio SFX from server events.
- `tests/` — pytest; conftest + foundation tests.

**How to add content:**
- Upgrade: dataclass in `pongue/content/upgrades.py`, hooked to the event bus + stat pipeline; serializable as id+stacks.
- Opponent: archetype in `pongue/sim/ai.py` (reaction delay, prediction, speed, aim error, personality).
- Boss: phased rules in `pongue/content/bosses.py`.
- Modifier: composable match modifier in `pongue/content/modifiers.py` (never unwinnable).

## 4. Testing

**Framework:** pytest (`requirements-dev.txt`).

**Run:** `pytest -q`

**M1 coverage:** app factory, config classes, title/new-run/help pages render, `/healthz` returns JSON with `supabase: "disabled"`.

**Planned (later milestones):** collision math / no tunneling, determinism (same seed+inputs), map generation validity, every upgrade unit test, shop/reward weighting + anti-scum, save/load round-trip, Flask routes + CSRF, SocketIO connect/input/snapshot/pause, boss phases, "Supabase disabled makes no network calls", headless bot + `tools/simulate.py` balance runs.

## 5. Bugs

None known yet (M1 just started).

## 6. Content inventory

Upgrades: 0 implemented (M5). Opponents: 0 (M6). Modifiers: 0 (M6). Bosses: 0 (M6). Events: 0 (M4). Loadouts: 0 (M6). Plan targets: ≥40 upgrades, ≥6 loadouts, ≥8 opponent archetypes, ≥8 modifiers, 3 phased bosses, ≥12 events.

## 7. Supabase readiness

Scaffolded: `repositories/supabase.py` stub with full method signatures raising `NotEnabledError`; config flags (`SUPABASE_ENABLED=false` default, `SUPABASE_URL`, keys); `SyncOutbox` model + outbox repo; `docs/supabase.md` to be written (M7). Test to assert no network calls when disabled is planned. Not enabled; game works 100% offline with SQLite.

## 8. Stretch / future ideas (not completed)

Endless mode after final boss, daily seed challenge, replay playback from stored input logs, local two-player versus, more bosses, gamepad support, achievements, richer procedural music, enabling Supabase sync worker behind its flag.
