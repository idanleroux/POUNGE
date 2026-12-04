# PONGUE — A Pong Roguelike (Flask / Python Edition): Autonomous Build Plan

## 0. READ THIS FIRST — YOUR OPERATING MODE

You are the sole developer, designer, tester and producer of this game. You have **full control** of the project.

1. **Do not stop working until the game is complete** per the Definition of Done (section 14). Do not ask the user questions. Do not wait for approval. Do not stop to "check in".
2. **Make every decision yourself** using your best judgment. If this plan is silent, ambiguous, or you think something is wrong, decide, proceed, and record the decision in `projectreport.md` (section 13). This plan is a strong default, not a cage: you may deviate when you have a good reason, but log why.
3. **Work in a loop: Build → Run/Test → Fix → Improve.** After every meaningful chunk of work, run the tests and start the app. If anything errors, fix it immediately, before adding features. Never leave the project in a broken state.
4. **When the required scope is done, keep going:** polish, balance, add content, add juice, fix edge cases, until the Definition of Done is fully met and the stretch list has been worked through as far as sensible.
5. **Self-recover.** If a library, tool or approach fails, try another rather than stopping. If a feature proves too costly, simplify it, log it, move on.
6. Use git if available (`git init` if needed). Small commits, clear messages.
7. Keep `projectreport.md` current as you go, not at the end.

---

## 1. Concept

**PONGUE** is a single-player roguelike built on Pong. A run is a path of ~12 encounters. You control a paddle; each match is a short Pong game against an AI opponent with its own rules and tricks. Winning earns coins and lets you pick **upgrades** that warp Pong's rules (multi-ball, curving shots, abilities, ball types). Lose all HP and the run ends. Between runs you unlock permanent content. Every run should feel different thanks to random upgrades, branching paths and enemy modifiers.

**Pillars**
- **Pong at the core:** readable, fast, fair. One paddle on one axis, a ball.
- **Build crafting:** upgrades combine in satisfying, sometimes broken, ways.
- **Juice:** screenshake, particles, hit-stop, sound. It must *feel* great.
- **Short sessions:** a run is ~15-25 minutes; a match 30-90 seconds.

**Aesthetic:** neon synthwave on dark; glowing lines, particles. All art is drawn by code (no external image assets needed).

---

## 2. Core Technology Decisions (fixed unless blocked)

The goal is **a Python/Flask project where all game logic lives in Python**. The user's primary language is Python and their environment may be Termux on a phone, so favor pure-Python, easy-to-install dependencies and avoid anything that needs compiling.

- **Language/Backend:** Python 3.10+ and **Flask** (app factory pattern, blueprints). Jinja2 templates for every non-match screen (server-rendered HTML + plain forms with POST/redirect; no SPA framework).
- **The one browser reality:** a browser cannot render a real-time game without a tiny script. Therefore the web client contains a **thin, dumb JavaScript layer (`static/js/client.js`) that only draws the state it is sent on a `<canvas>` and forwards input.** It contains **zero game rules**: no physics, no scoring, no upgrades, no AI. Keep it small (target < 400 lines) and well commented. Everything that decides what happens lives in Python.
- **Authoritative simulation in Python:** the match simulation runs **server-side in pure Python** in a package (`pongue/sim/`) that does not import Flask. The server is the single source of truth.
- **Real-time transport:** **Flask-SocketIO in `threading` async mode with `simple-websocket`** (pure Python, installs fine on Termux; avoid eventlet/gevent). Client sends **input intents** (`target_y` or axis, ability pressed, sequence number). Server runs a fixed-timestep loop and emits **state snapshots** (~30-60 Hz, adaptive). Client interpolates between snapshots and may locally predict its own paddle for responsiveness (cosmetic only; server state wins).
  - **Fallback (if WebSockets prove unreliable in the environment):** Server-Sent Events for snapshots + `POST` for inputs, or plain HTTP long-polling. Hide the transport behind an interface so it can be swapped. Log the decision.
  - Design assumption: the server is the player's own machine/phone on localhost or LAN, so latency is low. Make it playable on a normal broadband connection anyway (snapshots carry timestamps, interpolation buffer ~50-100 ms).
- **Simulation details:** fixed timestep **120 Hz** inside a dedicated per-match thread/greenlet-free loop (use `threading` + monotonic clock with an accumulator and sleep). Deterministic: all gameplay randomness uses a **seedable `random.Random`** instance owned by the match. The same seed + same recorded inputs must produce identical outcomes (needed for tests, bots and replays). Use **swept (continuous) collision** so fast balls never tunnel.
- **Performance budget (Python is slower):** no numpy; use plain floats and `__slots__` or dataclasses with slots; avoid per-tick allocations in hot loops; cap entities (balls ≤ 12, particles are **client-side visual only**, never simulated server-side); the sim loop must run with headroom on a mid-range phone. Provide an adaptive snapshot rate and a "low power" setting in the config. Profile (`cProfile`) at least once and record results.
- **Database:** **SQLAlchemy (via Flask-SQLAlchemy)** with **SQLite by default** (`instance/pongue.db`), configured by a `DATABASE_URL` env var so it can point to Postgres (e.g. Supabase) later with **no code changes**. Auto-create tables on first run. Include simple versioned migrations (Flask-Migrate/Alembic if easy to install; otherwise a small hand-written `schema_version` table + upgrade functions). Keep the DB layer behind a **repository interface** (section 9).
- **Supabase (FUTURE, NOT ENABLED):** build the scaffolding and documentation so enabling it later is easy, but ship it **disabled** (section 9). The game must work 100% offline with SQLite and must never make a network call to Supabase when disabled.
- **Sessions/identity:** a local **guest profile** tied to a signed Flask session cookie (secret from env var, auto-generated dev default). All saves belong to a profile row. Accounts are a future/Supabase concern (stub only).
- **Audio:** the client plays procedural **WebAudio** sound effects triggered by **events the server includes in snapshots** (e.g. `"hit"`, `"score"`, `"wall"`). The audio code is a small, separate JS file with no game logic. Sound toggle/volume stored in settings.
- **Testing:** **pytest** for everything (sim, services, repositories, Flask routes via the test client, SocketIO via the SocketIO test client). Dependencies are installed with `pip install -r requirements.txt` (plus `requirements-dev.txt` for pytest).
- **Dependencies (keep it tiny):** `flask`, `flask-socketio`, `simple-websocket`, `flask-sqlalchemy` (SQLAlchemy), optionally `flask-migrate`, `python-dotenv`. Dev: `pytest`. Optional extras in a separate file `requirements-supabase.txt` (e.g. `psycopg2-binary` or `psycopg[binary]`, `pyjwt`, `httpx`) that are **not** required to run. If any package is hard to install in the environment, pick a pure-Python alternative and log it.
- **Run it:** `python run.py` (or `flask run`), then open `http://localhost:5000`. Provide `run.py`, a `README.md`, and bind to `0.0.0.0` via an env flag so a phone/other device on the LAN can connect.

### Project structure
```
/run.py
/README.md
/plan.md                    (this file)
/projectreport.md           (decision log + progress report)
/requirements.txt
/requirements-dev.txt
/requirements-supabase.txt  (optional, future)
/.env.example
/config.py                  (Config classes: Dev/Test/Prod; all env-driven)
/pongue/
  __init__.py               (create_app factory)
  extensions.py             (db, socketio)
  models.py                 (SQLAlchemy models)
  sim/                      (PURE PYTHON GAME LOGIC, no Flask imports)
    world.py  ball.py  paddle.py  collisions.py  scoring.py
    ai.py  events.py (event bus)  stats.py (stat modifier pipeline)
    rng.py  match.py (Match class: step(inputs, dt) -> snapshot)
  content/                  (data-driven: upgrades.py, ball_types.py, opponents.py,
                             bosses.py, modifiers.py, events.py, unlocks.py)
  run/                      (run state machine, map generation, rewards, shop, meta)
  services/                 (RunService, MatchService, ProfileService, MetaService)
  repositories/             (base.py interface, sql.py, supabase.py [stub, disabled])
  web/
    pages.py                (blueprint: HTML screens)
    api.py                  (blueprint: JSON endpoints)
    sockets.py              (SocketIO events + match loop manager)
  templates/                (base.html + one template per screen)
  static/
    css/ (neon theme, responsive)
    js/client.js            (THIN canvas renderer + input forwarder)
    js/audio.js             (procedural WebAudio from server events)
/tests/
/tools/                     (simulate.py: headless balance/crash runner; seed_demo.py)
/docs/supabase.md           (how to enable Supabase later; schema SQL; RLS notes)
```

---

## 3. Core Match Rules

- **Arena:** logical **1280×720** playfield (the client scales it to fit with letterboxing; the server only knows logical units). Player paddle on the **left**, opponent on the **right**. Top/bottom are bounce walls (modifiers may alter this).
- **Paddle:** vertical movement only. Default height ~120, width ~16, max speed ~900 units/s with light smoothing. Hit angle depends on where the ball strikes (center = flat, edges = steep, max ~60°). Paddle velocity adds a little spin/speed.
- **Ball:** radius ~10. Starts ~520 units/s, **speeds up ~4% per paddle hit** up to a cap (~1400), resets each point. Always enforce a minimum horizontal velocity component to avoid vertical stalemates.
- **Scoring:** first to the stage's target score wins (default 5; elites 7; bosses have special rules). No deuce; add sudden death if a tie would otherwise stall.
- **Serve:** after each point, a ~1 s countdown, then the ball is served toward whoever just *lost* the point at a seeded shallow random angle.
- **HP (lives):** the player has **HP for the whole run** (start 5). Each point the opponent scores costs 1 HP. Winning a match does not restore HP. 0 HP ends the run. Every point matters.
- **Rally failsafe:** if a rally exceeds ~25 s, nudge ball speed up.
- **Game feel via events:** the sim emits events (`hit`, `strong_hit`, `wall`, `score`, `serve`, `phase_change`, `upgrade_trigger`). The client turns these into screenshake, hit-stop-style freezes (client-side visual pause), particles, paddle squash and pitched SFX. The server may add a tiny authoritative hit-stop (a few ticks) only if it feels good; log the decision.
- **Pause/disconnect:** if the client disconnects mid-match, auto-pause (and persist run state at the last node boundary) so the match can resume or be forfeited. Never crash a match thread; wrap loops in safe handlers and always clean up threads when matches end.

### Abilities
One **active ability slot** (cooldown-based; Space / click / on-screen button). Default **Smash**. Others come from upgrades/unlocks.

---

## 4. Run Structure

A run is **12 nodes** along a generated map, in **3 Acts of 4 nodes**:

- Each act: 3 choice layers, then a closing **Boss**. Each layer offers **2-3 node choices** (Slay-the-Spire-style but small). Three bosses total; Act 3's is the Final Boss.
- **Node types:**
  - **Match:** standard opponent from the act's pool. Reward: coins + choose 1 of 3 upgrades.
  - **Elite Match:** harder, with modifiers, target 7. Reward: coins + upgrade choice with better rarity odds + relic chance.
  - **Shop:** spend coins on upgrades, healing, removing a bad/cursed upgrade, rerolls.
  - **Rest:** choose: heal 2 HP, or evolve one owned upgrade.
  - **Event:** short text event with 2-3 risky choices.
  - **Boss:** unique phases (section 8).
- Maps always connect, and every act has at least one shop and one rest reachable. The **seed** determines the whole map; allow a typed seed on the new-run screen.
- **Difficulty:** act number scales opponent speed and shrinks reaction error; modifiers get nastier. **Ascension levels 1-5** (unlocked after a win), each adding a harsher rule (less HP, faster ball, more elites...).
- **Run state lives in the database** (server-authoritative). A run can be resumed after a refresh or server restart from the last completed node. All reward/shop rolls are seeded and stored, so refreshing the page cannot reroll them (anti-scum).

---

## 5. Upgrades

Data-driven. Each upgrade is a Python object/dataclass: `id, name, description, rarity (common/uncommon/rare/legendary), tags, stackable, max_stacks, evolves_to, hooks`. Hooks are Python callables bound to the **event bus**: `on_hit, on_score, on_conceded, on_serve, on_tick, on_ability, modify_stats`. Build a clean **event bus + stat modifier pipeline** so upgrades compose without special-casing. Upgrade effects must be fully serializable as "owned upgrade ids + stacks" so run state can be saved/restored from the DB.

Build **at least 40 upgrades** (minimum list below; invent more):

**Paddle:** Wide Body (+height, stack x3), Featherweight (+speed), Magnet Edge (pulls ball when close), Twin Paddles (smaller mirrored second paddle, rare), Spring Loaded (faster edge hits), Shock Absorber (no speed-up for a few seconds after conceding), Gravity Well (pull on your hit).

**Ball:** Multi-Ball (extra ball every N hits), Split Shot (splits after midfield; one is a decoy), Heavy Ball (slower, pushes opponent paddle), Curveball (curves per paddle motion), Phase Ball (passes through first wall hit per point), Ghost Ball (briefly invisible after midfield; client hides it based on a snapshot flag), Boomerang (reverses once per point), Ricochet (wall bounces add speed/score potential).

**Offense:** Smash (default ability), Overcharge (every 5 hits a guaranteed fast steep shot), Pierce (passes through opponent paddle once per point, legendary), Sniper (8+ hit rally aims next shot at far edge), Two for One (fast-ball points count double).

**Defense:** Second Wind (once per run ignore a lost point), Armor Plating (first conceded point each match is free), Mirror Shield (ability: back wall bounces ball once per match), Time Dilation (ability: slow time 1.5 s), Lifesteal (every 8 points scored heals 1 HP).

**Economy:** Pocket Change (+coins per point), Interest (10% of coins per match, capped), Bargain Hunter (-20% shop prices), Gambler (free rerolls, weirder offers).

**Synergy / Weird:** Chain Lightning (every 3rd consecutive hit shrinks opponent paddle for the rally), Overclock (higher speed cap, bonus coins at high speed), Pinball Mode (bumpers), Paddle Bomb (ability: mine that stuns opponent), Echo (last gained upgrade rarely triggers twice). **Cursed** upgrades with downsides: Glass Cannon (much faster ball, -2 HP), Blind Faith (ball hidden half the time, big coin gain), etc.

**Evolving:** at Rest nodes an owned upgrade can evolve to a stronger variant (`evolves_to`). Implement for at least 10 upgrades.

**Bounded bad luck:** reward choices should never be all useless (weight by owned upgrades, avoid duplicates of non-stackables); always allow "skip for coins".

---

## 6. Loadouts (starting ball type + ability)

Chosen at run start; more unlock via meta-progression. Minimum:
1. **Classic:** Smash, balanced.
2. **Comet:** faster ball, shows a short predicted-path trail; weaker Smash.
3. **Orbit:** satellite ball that can score on contact when the main ball scores.
4. **Pinball:** arena starts with bumpers; lower base HP, higher coin gain.
5. **Glass:** points count extra but only 3 HP.
6. **Architect (unlock):** starts with Time Dilation and 2 random upgrades.

---

## 7. Opponents and Modifiers

### Opponent AI (in Python, `sim/ai.py`)
AI = reaction delay, prediction accuracy (does it predict wall bounces?), max speed, aim error, personality. Never perfect; telegraph behavior via snapshot flags the client can show. Archetypes (each with 2-3 visual variants):
- **Rookie** (slow, no bounce prediction), **Wall** (big, slow, predictable), **Sprinter** (fast, small, mispredicts bounces), **Trickster** (fake-outs), **Twins** (two small paddles zone-defending), **Ghost** (periodically semi-transparent), **Sniper** (aims at player's far edge), **Mimic** (copies one of your upgrades for the match, visibly).

Opponents come from per-act pools; elites are named, upgraded versions with one extra mutation.

### Match Modifiers (shown before play)
Low Gravity Walls, Fog (client-side render flag), Moving Obstacle, Shrinking Arena, Double Time, Mirror Controls (telegraphed), Portals, Speed Lanes. Modifiers are composable; **none may make a match unwinnable**. The bot tests that.

---

## 8. Bosses (3, in `content/bosses.py`)

Bosses have multiple **phases**, unique rules, learnable patterns, and fair telegraphs. Boss fights are won by depleting a boss health bar (points = damage) unless stated.
1. **Act 1: THE CRT (Core Cabinet):** big paddle; phase 2 adds moving glitch-bar obstacles; phase 3 fires extra balls from corners.
2. **Act 2: THE PRISM / TWINS:** two coordinated paddles (defender + attacker); the ball cycles colors and only certain colors damage the boss.
3. **Act 3: THE ARCHITECT (Final Boss):** rewrites rules mid-fight (gravity flip, control swap, turns one of your upgrades against you), ending in a high-speed shrinking-arena duel.

Each boss gets an intro title card (HTML overlay), escalating music intensity cues, a phase-change event with screenshake, and clear tells.

---

## 9. Database and Supabase Scaffolding

### Models (SQLAlchemy; names are suggestions)
- `Profile` (id UUID string, created_at, display_name, settings JSON, meta JSON: shards, unlocks, ascension, codex flags)
- `Run` (id, profile_id, seed, status [active/won/lost/abandoned], loadout, ascension, act, node_index, hp, coins, upgrades JSON, map JSON, rng_state/rolls JSON, started_at, ended_at, schema_version)
- `MatchRecord` (id, run_id, node_id, opponent, modifiers JSON, result, score, duration, longest_rally, seed, input_log optional)
- `Stat` (profile aggregates: wins, losses, best run, fastest win, total points, longest rally)
- `LeaderboardEntry` (id, profile_id, seed, score, ascension, loadout, created_at; local table now, cloud later)
- `SyncOutbox` (id, table, record_id, op, payload JSON, created_at, synced_at nullable) — a **local-first outbox** that records changes for future cloud sync. It is written to but **never processed while Supabase is disabled**.
- `SchemaVersion`

### Repository layer
Define abstract repositories (`ProfileRepo, RunRepo, MatchRepo, StatsRepo, LeaderboardRepo`) in `repositories/base.py`. Services depend only on these interfaces. Implement `SqlRepos` (default, SQLAlchemy) fully. Implement `SupabaseRepos` in `repositories/supabase.py` as a **documented stub**: methods exist with signatures and docstrings, raise `NotEnabledError`, and nothing imports network libraries at module import time. A factory picks the implementation from config.

### Config flags (in `config.py` and `.env.example`)
```
DATABASE_URL=sqlite:///instance/pongue.db
SUPABASE_ENABLED=false
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_JWT_SECRET=
SECRET_KEY=change-me
```
With `SUPABASE_ENABLED=false` (the default), **no Supabase code path runs and no network calls happen**; a test must assert this. Document two future paths in `docs/supabase.md`:
1. **Postgres-only:** point `DATABASE_URL` at the Supabase Postgres connection string; SQLAlchemy models work unchanged (note psycopg install; keep UUID/JSON column types portable between SQLite and Postgres, e.g. via SQLAlchemy's generic types).
2. **Full integration:** Supabase Auth (verify JWT in a stub `auth.py`, map to `Profile`), cloud saves and leaderboards via the outbox sync worker (a future module `services/sync.py` stub), Row Level Security policy examples, and the Postgres schema SQL (`docs/supabase.sql`). Mark all of this clearly as **not enabled / future infrastructure**.

Add a `/admin/health` (or `/healthz`) JSON endpoint reporting DB status and `supabase: "disabled"`.

---

## 10. Pages and UX

Server-rendered pages (Jinja2, responsive CSS, big touch targets, works on phone and PC):
**Title → New Run (loadout, seed, ascension) → Map → (Match | Shop | Event | Rest | Reward) → … → Boss → Victory / Game Over → Run Summary**, plus **Vault** (unlocks), **Codex**, **Stats/Leaderboard (local)**, **Settings**, and a **Help/How to play** page.

- **Match page:** a full-viewport canvas, HUD drawn by the client from snapshot data (HP, coins, score, ability cooldown, upgrade icons, boss bar, modifier labels), pause overlay (Esc / button) that pauses the server sim, mobile touch controls (drag to move, ability button), and keyboard/mouse support. Landscape preferred; show a rotate hint in portrait.
- Upgrade icons are generated procedurally (glyph/shape + rarity color), served as inline SVG from templates or Python helpers.
- **Tutorial:** short, skippable guided first match.
- **Accessibility:** colorblind-safe palette option, reduce-motion/screenshake toggle, volume, large tap targets, auto-pause on tab blur/disconnect.
- **Events (≥12):** e.g. Shady Vendor (cursed upgrade), Broken Console (HP for upgrade gamble), Old Champion (duel for a relic), Free Practice, Glitch (duplicate or delete an upgrade).
- All state-changing actions are POST with CSRF protection (a simple token via session, or Flask-WTF if easy), and **server-side validated** (never trust the client on coins, HP, upgrades or results). Only the server reports match results.

---

## 11. Meta-Progression

- **Shards** earned per run (more for better runs). Spend in the **Vault**: new loadouts, new upgrades added to the pool, a small capped starting-HP bonus, cosmetic paddle/ball colors and trails, Ascension levels.
- **Codex:** all upgrades/opponents/bosses with `???` until discovered.
- **Stats:** best run, wins, total points, fastest win, longest rally.
- Keep meta power gentle; skill and build choices matter most.

---

## 12. Bot, Simulation Tool and Testing

- `tests/` uses **pytest**. Required coverage: collision math and no tunneling at max speed, no stuck balls, scoring/serve, RNG determinism (same seed + same inputs → identical result), map generation validity (always connected, shop and rest reachable), every upgrade's effect (one test each), upgrade combinations don't throw, shop/reward weighting and anti-reroll, save/load round-trip through the repositories, Flask routes (render, redirects, validation, CSRF), SocketIO connect/input/snapshot/pause flow, boss phase transitions, and "Supabase disabled makes no network calls".
- **Headless bot** (`tests/bot.py` or `pongue/sim/bot.py`): plays real `Match` objects with parameterized skill (low/medium/high) by feeding inputs directly (no web layer). Used for smoke tests and balance.
- **`tools/simulate.py`:** runs hundreds of seeded full runs headlessly (fast; no sleeping, no sockets) and reports win rates by act, average run length, upgrade pick and win rates, crashes. Use it to tune so that on Ascension 0: a **medium bot wins ~10-25%** of runs, a **high-skill bot ~40-70%**, a low-skill bot rarely clears Act 2. Fix outlier upgrades.
- **Fuzzing:** random inputs, random upgrade combinations, extreme speeds, rapid pause/resume, disconnects mid-match; fix every exception.
- **Manual smoke:** start the server, drive it with the Flask/SocketIO test clients (and a browser automation tool if one is available; don't block on it) to play a match through the real transport and confirm snapshots arrive at the target rate.
- Run the full suite after each milestone and before finishing; record results in `projectreport.md`.

---

## 13. `projectreport.md` — REQUIRED

Create and maintain it throughout, in this order:
1. **Summary** (what the game is, how to run it, current status).
2. **Decision Log:** every judgment call or deviation, as a dated entry: *Decision, Alternatives considered, Reason.* Write each entry when the decision is made.
3. **Architecture notes** (module map, event bus, transport, how to add an upgrade/opponent/boss/modifier).
4. **Testing:** what is tested, how to run it, results, known gaps, balance numbers, profiling results.
5. **Bugs:** found/fixed, and open issues.
6. **Content inventory** (counts of upgrades, opponents, modifiers, bosses, events, unlocks).
7. **Supabase readiness:** what is scaffolded, what remains, how to enable.
8. **Stretch / future ideas** not completed.

---

## 14. Milestones and Definition of Done

Work in order. Each milestone ends with passing tests and a runnable app.

**M1: Foundation.** App factory, config, extensions, DB models + SQLite, repository interfaces, base template and CSS, health endpoint, pytest setup. *Accept:* `python run.py` serves the title page; tests run.

**M2: Core Sim.** Pure-Python `Match`: ball physics with swept collisions, paddle angles, speed ramp, scoring, serve, HP, basic AI, deterministic RNG. *Accept:* headless bot completes matches; tests cover collisions, determinism and stuck-ball prevention.

**M3: Real-Time Web Match.** Socket transport, match manager thread, snapshots, thin canvas client with interpolation, keyboard/mouse/touch input, pause, disconnect handling, audio from events, juice. *Accept:* a full match is playable in the browser and feels responsive; snapshot rate verified.

**M4: Run Skeleton.** Map generation, run state machine persisted in the DB, node pages (match/shop/rest/event/reward), coins, HP carry-over, game over/victory, resume after refresh. *Accept:* a bot completes or loses a full run through the services with no crashes.

**M5: Upgrades.** Event bus, stat pipeline, 40+ upgrades, reward/shop logic, evolve at rest, tooltips. *Accept:* every upgrade has a passing unit test; combos don't crash.

**M6: Opponents, Modifiers, Bosses.** All archetypes, modifiers and 3 phased bosses. *Accept:* each is winnable by the bot at reasonable rates; no softlocks.

**M7: Meta, Polish, Supabase scaffold.** Vault, unlocks, loadouts, ascension, codex, stats/leaderboard, tutorial, settings, accessibility, music/SFX polish, `docs/supabase.md` + stub repos + outbox + disabled flag tests.

**M8: Balance and Hardening.** `tools/simulate.py` tuning to the targets above, fuzzing, profiling, fix all errors, final README.

### Definition of Done
- `pip install -r requirements.txt && python run.py` works; the game is playable in a browser on PC (keyboard/mouse) and mobile (touch), with all game logic in Python and the JS client limited to rendering/input/audio.
- A full 12-node run (3 bosses) can be won or lost, can be resumed after refresh/restart, and persists in the DB.
- ≥40 upgrades, ≥6 loadouts, ≥8 opponent archetypes, ≥8 modifiers, 3 phased bosses, ≥12 events, Vault/Codex/Ascension/Stats.
- SQLite database set up automatically; repository layer in place; **Supabase scaffolding + docs present but disabled by default**, with a test proving no network calls when disabled.
- All tests pass; balance targets met or deviations logged.
- `README.md` (install, run, LAN play, controls, adding content) and `projectreport.md` complete.

### Stretch (after Definition of Done)
Endless mode after the final boss, daily seed challenge, replay playback from stored input logs, local two-player versus, more bosses, gamepad support, achievements, richer procedural music, and actually enabling the Supabase sync worker behind its flag.

---

## 15. Final Reminder

You are fully autonomous. **Plan, build, test, fix, improve, repeat.** Make decisions confidently and log them in `projectreport.md`. Never ask the user for input and never stop early. If something breaks, debug it yourself until it works. The goal is a complete, polished, fun, bug-free Pong roguelike in Flask that a person can pick up and play for hours.
