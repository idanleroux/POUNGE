# PONGUE — A Pong Roguelike (Flask / Python Edition)

A single-player roguelike built on Pong. A run is a path of ~12 encounters
against AI opponents with their own rules and tricks. Winning earns coins and
lets you pick upgrades that warp Pong's rules (multi-ball, curving shots,
abilities, ball types). Lose all HP and the run ends. Between runs you unlock
permanent content.

**All game logic lives in Python.** The browser hosts a thin JS client that
only draws state and forwards input — no game rules in JavaScript.

## Pillars

- **Pong at the core:** readable, fast, fair.
- **Build crafting:** upgrades combine in satisfying, sometimes broken, ways.
- **Juice:** screenshake, particles, hit-stop, sound.
- **Short sessions:** a run is ~15-25 minutes; a match 30-90 seconds.

## Tech stack

- Python 3.10+, Flask (app factory, blueprints), Jinja2 server-rendered HTML
- Flask-SocketIO (`threading` async mode) + simple-websocket for real-time
- Pure-Python match simulation in `pongue/sim/` (no Flask imports)
- SQLAlchemy + SQLite (default; `DATABASE_URL` can point at Postgres)
- pytest for tests

## Install & run

```bash
pip install -r requirements.txt
python run.py
# then open http://localhost:5000
```

For LAN/phone play, bind to all interfaces:

```bash
PONGUE_BIND_ALL=1 python run.py
# open http://<your-computer-ip>:5000 on another device
```

Configuration lives in `.env` (copy `.env.example`). `SECRET_KEY` is
auto-generated if unset; `DATABASE_URL` defaults to `instance/pongue.db`
(offline, no network). Supabase is **disabled by default** (`SUPABASE_ENABLED=false`)
and never makes network calls.

## Controls (match page)

- W / S or Up / Down arrow — move paddle
- Space — active ability (default Smash)
- Mouse / touch drag — aim paddle
- Esc — pause

## Project layout

```
run.py                  app entry point
config.py               env-driven config (Dev/Test/Prod)
requirements.txt        runtime deps (pure Python)
requirements-dev.txt    pytest
requirements-supabase.txt optional future Supabase deps
.env.example            environment config
pongue/
  __init__.py           create_app factory
  extensions.py         db + socketio
  models.py             SQLAlchemy models
  sim/                  pure-Python game logic (match, ball, ai, events, stats, rng, bot)
  content/              upgrades, upgrade_hooks, opponents, modifiers, events
  run/                  map generation + run state machine
  services/             ProfileService, RunService, MatchService, MetaService
  repositories/         base interfaces, sql impl, supabase stub (disabled)
  web/                  pages, api, sockets blueprints
  templates/            Jinja2 screens
  static/               css + js (thin client, audio, vendored socket.io-client)
tests/                  pytest suite
docs/supabase.md        how to enable Supabase later (future, disabled)
```

## Tests

```bash
pip install -r requirements-dev.txt
pytest -q
```

## Milestones (per plan.md)

M1 Foundation ✔ — app factory, config, SQLite models, repositories, health endpoint, pages
M2 Core Sim ✔ — 120 Hz fixed timestep, swept collisions, deterministic snapshots
M3 Real-Time Web Match ✔ — SocketIO match manager, thin JS client, snapshots
M4 Run Skeleton ✔ — seeded map, run state machine persisted in DB, node advancement
M5 Upgrades ✔ — 50 upgrades, stat modifiers + event-bus hooks, reward picker
M6 Opponents/Modifiers/Bosses ✔ — 8 archetypes, 8 modifiers, boss nodes
M7 Meta/Polish/Supabase scaffold ✔ — stats, leaderboard, shards, unlocks, docs/supabase.md
M8 Balance/Hardening — in progress (balance simulation, fuzzing, profiling)

## Definition of Done

- `pip install -r requirements.txt && python run.py` works; playable in a browser.
- A full 12-node run (3 bosses) can be won or lost, resumed after refresh, persisted in the DB.
- ≥40 upgrades, ≥8 opponent archetypes, ≥8 modifiers, 3 bosses, ≥12 events.
- SQLite auto-setup; repository layer in place; Supabase scaffolding present but disabled.
- All tests pass; README + projectreport.md complete.

## License

Unlicensed — build on it freely.
