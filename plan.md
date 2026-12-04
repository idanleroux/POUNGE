# PONGUE — A Pong Roguelike: Autonomous Build Plan

## 0. READ THIS FIRST — YOUR OPERATING MODE

You are the sole developer, designer, tester and producer of this game. You have **full control** of the project.

1. **Do not stop working until the game is complete** per the Definition of Done (section 12). Do not ask the user questions. Do not wait for approval. Do not stop to "check in".
2. **Make every decision yourself** using your best judgment. If this plan is silent, ambiguous, or you think something here is wrong, decide, proceed, and record the decision in `projectreport.md` (section 11). This plan is a strong default, not a cage: you may deviate when you have a good reason, but log why.
3. **Work in a loop: Build → Run/Test → Fix → Improve.** After every meaningful chunk of work, run the tests and the game. If anything errors, fix it immediately, before adding features. Never leave the project in a broken state at the end of a work session.
4. **When the required scope is done, keep going:** polish, balance, add content, add juice, fix edge cases, until the Definition of Done is fully met and the stretch list has been worked through as far as sensible.
5. **Self-recover.** If a tool, library or approach fails, try a different approach rather than stopping. If a feature proves too costly, simplify it, log it, move on.
6. Commit often if git is available (`git init` if needed). Small commits, clear messages.
7. Keep a running `projectreport.md` (see section 11). Update it as you go, not at the end.

---

## 1. Concept

**PONGUE** is a single-player roguelike built on Pong. A run is a path of ~12 encounters. You control a paddle; each match is a short Pong game against an AI opponent with its own rules and tricks. Winning matches earns coins and lets you pick **upgrades** that warp the rules of Pong (multi-ball, curving shots, paddle abilities, ball types). Lose all HP and the run ends. Between runs, unlock permanent content ("meta-progression"). Every run should feel different because of random upgrades, branching paths, and enemy modifiers.

**Pillars**
- **Pong at the core:** moment-to-moment play stays readable, fast and fair. One paddle, one axis of movement (vertical), a ball.
- **Build crafting:** upgrades combine in satisfying, sometimes broken, ways.
- **Juice:** screenshake, particles, hit-stop, procedural sound. It must *feel* great.
- **Short sessions:** a full run takes about 15-25 minutes; a single match 30-90 seconds.

**Aesthetic:** neon vector / synthwave on dark. Glowing lines, particles, CRT-ish bloom (cheap canvas glow, optional scanline toggle). All art is drawn with code. No external image assets required.

---

## 2. Technology Decisions (fixed unless blocked)

The user develops in a constrained environment (an AI coding agent possibly running in Termux on a phone), so choose maximum portability and zero heavy dependencies.

- **Platform:** HTML5 Canvas 2D game, plain **vanilla JavaScript (ES modules)**. No framework, no bundler, no build step, no npm runtime dependencies.
- **Run it with:** any static server, e.g. `python3 -m http.server 8000`, then open `http://localhost:8000`. Also add a tiny `serve.sh` / README note. The game must also work if the user just opens a hosted copy; make sure all paths are relative.
- **Rendering:** a fixed logical resolution of **1280×720**, scaled to fit the window with letterboxing, crisp on high-DPI screens. Fully responsive to window resize and phone orientation (prefer landscape; show a "rotate device" hint in portrait).
- **Input:** keyboard (W/S or Up/Down, Space = ability, Esc = pause), mouse (paddle follows cursor Y, click = ability), and **touch** (drag anywhere on the left half to move the paddle, on-screen ability button on the right). All three must work. Support gamepad as stretch.
- **Simulation:** **fixed timestep (120 Hz)** deterministic simulation, decoupled from rendering (requestAnimationFrame with an accumulator). Interpolate for rendering. Use a **seedable PRNG** (e.g. mulberry32) for all gameplay randomness so runs and bugs are reproducible. Visual-only randomness (particles) may use a separate unseeded RNG.
- **Audio:** procedural **WebAudio** only (oscillators/noise envelopes) for all SFX and a simple generative music loop. Respect autoplay rules (start audio on first input). Mute/volume controls in settings.
- **Persistence:** `localStorage` for settings, meta-progression, unlocks, best runs. Wrap all access in try/catch with in-memory fallback. Version the save format.
- **Testing:** Node.js (built-in `node:test` and `assert`, no installs) for the headless simulation. Keep game logic **completely separate from rendering/DOM** so it runs in Node. If a browser automation tool (Playwright/Puppeteer) is available, use it for smoke tests; if not, do not block on it. Use a mocked canvas/DOM for smoke tests instead.
- **If you strongly prefer a different approach** (e.g. TypeScript compiled with a tool available in the environment), you may switch, but log the decision, and keep the zero-friction run experience.

### Suggested project structure
```
/index.html
/serve.sh
/README.md
/plan.md                 (this file)
/projectreport.md        (your decision log + progress report)
/src/
  main.js                (bootstrap, game loop, scaling)
  config.js              (all tunable numbers in one place)
  rng.js                 (seeded PRNG)
  input.js               (keyboard/mouse/touch/gamepad -> abstract intents)
  audio.js               (procedural sfx + music)
  render/                (draw helpers, particles, shake, glow, UI widgets)
  sim/                   (PURE LOGIC: world, ball, paddle, collisions, scoring, ai, effects)
  content/               (upgrades.js, ballTypes.js, opponents.js, bosses.js, modifiers.js, events.js, unlocks.js)
  run/                   (run state, map generation, shop, rewards, meta-progression)
  scenes/                (title, map, match, reward, shop, event, rest, gameover, victory, settings, codex)
  save.js
/tests/                  (node:test files + headless bot)
/tools/                  (simulate.js: runs N bot games for balance/crash testing)
```

---

## 3. Core Match Rules

- **Arena:** 1280×720 playfield. Player paddle on the **left**, opponent on the **right**. Top and bottom are bounce walls (some modifiers change this).
- **Paddle:** vertical movement only. Default height ~120 px, width ~16 px, max speed ~900 px/s with a small acceleration/smoothing so it feels crisp but not instant. Paddle hit angle depends on where the ball strikes (center = flat, edges = steep, max ~60°). Paddle velocity adds a little "english" spin/speed.
- **Ball:** radius ~10 px. Starts at ~520 px/s and **speeds up by ~4% per paddle hit** up to a cap (~1400 px/s), resetting on each point. Use **swept (continuous) collision** so fast balls never tunnel.
- **Scoring:** the ball passing a side's edge scores for the other side. **First to the stage's target score wins** (default 5; elites 7; bosses have their own rules). Win by ≥1 (no deuce), but add sudden death at 9-9-style ties if it ever happens.
- **Serve:** after each point a short countdown (≈1 s) then the ball is served toward the player who just *lost* the point, at a seeded random shallow angle.
- **HP (lives):** the player has **HP** for the whole run (start 5). Each point the opponent scores costs **1 HP**. Winning a match does not restore HP. 0 HP = run over. This makes every match a resource drain and every point matter.
- **Match timer failsafe:** if a rally exceeds ~25 s with no hit, nudge the ball speed up; never allow infinite stalemates (also guard against the ball getting stuck bouncing perfectly vertically; always enforce a minimum horizontal velocity component).
- **Hit-stop and feel:** tiny freeze (30-60 ms) on strong hits, screenshake scaled to ball speed, particle bursts, paddle squash and stretch, a ball trail, and a pitched SFX that rises with rally length.

### Abilities
The player has **one active ability slot** (cooldown-based, triggered by Space / click / touch button). Start with **Smash** (see below). Others come from upgrades or unlocks. Only one active at a time unless an upgrade grants more slots.

---

## 4. Run Structure

A run is **12 nodes** along a generated map, in **3 Acts of 4 nodes**:

- Each act: 3 choice-layers then a closing node. The map is a simple branching graph: each layer offers **2-3 node choices** (like Slay the Spire, but small and readable). Act 1 ends in a **Boss**, Act 2 ends in a **Boss**, Act 3 ends in the **Final Boss**. (Therefore 3 bosses total; the 4th node of each act is the boss.)
- **Node types:**
  - **Match** (standard): opponent from the current act's pool. Reward: coins + choose 1 of 3 upgrades.
  - **Elite Match:** harder, modifiers, target score 7. Reward: coins + choose 1 of 3 upgrades with higher rarity odds + a relic chance.
  - **Shop:** spend coins on upgrades, healing, removing a bad upgrade/curse, and rerolls.
  - **Rest:** choose one: heal 2 HP, or upgrade (evolve) one owned upgrade.
  - **Event:** a short text event with 2-3 choices and risk/reward (see events list).
  - **Boss:** unique rules (section 8).
- Ensure paths always connect and every act contains at least one shop and one rest reachable. The seed determines the whole map, shown on the title/run screen so runs can be shared (a "seed" text box on the new-run screen, optional).
- **Difficulty scaling:** act number raises opponent speed, reaction error shrinks, modifiers get nastier. Provide **Ascension levels** (meta): after beating the game, unlock Ascension 1-5, each adding a harsher rule (e.g. less starting HP, faster ball, elites more common).

---

## 5. Upgrades ("Cards")

Upgrades are the heart of the game. Implement a data-driven system: each upgrade is an object with `id, name, description, rarity (common/uncommon/rare/legendary), tags, stackable (bool), maxStacks, hooks` where hooks are functions called by the simulation event bus (`onHit`, `onScore`, `onConceded`, `onServe`, `onTick`, `onAbility`, `modifyStats`). Build a clean **event bus + stat modifier pipeline** so upgrades compose without special-casing.

Build **at least 40 upgrades**. Use this list as the minimum, and invent more freely. Balance via the simulation tool.

**Paddle**
- *Wide Body* (+20% paddle height, stackable x3)
- *Featherweight* (+paddle speed)
- *Magnet Edge* (paddle slightly pulls the ball when close)
- *Twin Paddles* (a second, smaller paddle mirrors your movement offset; rare)
- *Spring Loaded* (ball leaves faster off the paddle edges)
- *Shock Absorber* (hits do not speed up the ball, for a few seconds after you concede a point)
- *Gravity Well* (brief pull on the ball when it is near the paddle on your hit)

**Ball**
- *Multi-Ball* (spawn extra ball on a successful hit every N hits)
- *Split Shot* (ball splits in two after crossing midfield; one is a decoy that disappears on hit)
- *Heavy Ball* (slower but opponent paddle gets pushed when hit)
- *Curveball* (ball curves based on paddle motion at impact)
- *Phase Ball* (passes through the first wall hit, once per point)
- *Ghost Ball* (ball turns invisible for a moment after crossing midfield)
- *Boomerang* (once per point, the ball reverses direction at a random time even if it was heading to the opponent)
- *Ricochet* (each wall bounce adds a little speed and score potential)

**Offense**
- *Smash* (default ability: stronger, faster hit; very short window, short cooldown)
- *Overcharge* (every 5 hits, next hit is a guaranteed fast, steep shot)
- *Pierce* (ball passes through the opponent paddle once per point but scores only if it then reaches the edge; legendary)
- *Sniper* (sustained rally of 8+ hits makes the next hit aim straight at the opponent's far edge)
- *Two for One* (a point scored with the ball above a certain speed counts double toward the target)

**Defense / Survival**
- *Second Wind* (once per run, a lost point is ignored)
- *Armor Plating* (first point conceded each match costs no HP)
- *Mirror Shield* (ability: briefly makes the back wall bounce the ball, once per match)
- *Time Dilation* (ability: slows time for 1.5 s, long cooldown)
- *Lifesteal* (every 8 points scored heals 1 HP)

**Economy**
- *Pocket Change* (+coins per point)
- *Interest* (gain 10% of coins on hand, per match, capped)
- *Bargain Hunter* (shops 20% cheaper)
- *Gambler* (rerolls are free but the choices are weirder)

**Synergy / Weird**
- *Chain Lightning* (every 3rd consecutive hit arcs damage into the opponent, shrinking their paddle for the rally)
- *Overclock* (ball speed cap raised; score gives bonus coins at high speed)
- *Pinball Mode* (arena gains bumpers at the top and bottom)
- *Paddle Bomb* (ability: drop a mine on the opponent's side that stuns their paddle on touch)
- *Echo* (the last upgrade you gained triggers twice, rarely)
- Some **cursed** upgrades with big upside and a downside (offered at events/shops): *Glass Cannon* (ball much faster, HP -2), *Blind Faith* (ball hidden half the time, big coin gain), etc.

**Evolving:** at Rest nodes an owned upgrade can be "evolved" to a stronger variant (data field `evolvesTo`). Implement for at least 10 upgrades.

Make sure **bad luck is bounded**: the reward screen's three choices should never be all useless (weight by what you own, avoid pure duplicates of non-stackables, always allow *skip for coins*).

---

## 6. Ball Types (starting-loadout choice)

At run start, the player picks a **Loadout** (starting ball type + starting ability). Unlock more via meta-progression. Minimum:

1. **Classic** (default): Smash ability, balanced.
2. **Comet:** faster ball, leaves a trail that briefly shows its future bounce; weaker Smash.
3. **Orbit:** a small satellite ball orbits the main ball and can score on contact when the main ball scores.
4. **Pinball:** arena starts with bumpers; lower base HP, higher coin gain.
5. **Glass:** very high damage potential (points count more) but only 3 HP.
6. **Architect (unlock):** starts with Time Dilation and 2 random upgrades.

---

## 7. Opponents and Modifiers

### Opponent AI
Opponent AI is a function of: **reaction delay**, **prediction accuracy** (does it predict wall bounces?), **max speed**, **error amount** (aim jitter), and a **personality**. Never perfect. Telegraph its behavior so the player can learn it (e.g. it visibly "reads" the ball). Implement at least these archetypes, each with 2-3 visual variants:

- **Rookie:** slow reactions, no bounce prediction.
- **Wall:** big paddle, slow, hard to get past but predictable.
- **Sprinter:** very fast paddle, small, mispredicts bounces.
- **Trickster:** uses a short-lived fake-out (mirrors the ball position wrongly then snaps).
- **Twins:** two small opponent paddles, one up, one down, defend zones.
- **Ghost:** paddle goes semi-transparent on a timer (cannot be blocked by hazards).
- **Sniper:** hits harder and aims at the player's far edge.
- **Mimic:** copies one of the player's upgrades for the match (visibly).

Opponents are drawn per act from an act-appropriate pool; elites are upgraded versions with names and one extra mutation.

### Match Modifiers (applied to Elite and some Matches, shown before play)
- *Low Gravity Walls* (walls curve the ball),
- *Fog* (ball only visible near paddles),
- *Moving Obstacle* (a block drifts mid-field),
- *Shrinking Arena* (walls slowly close in),
- *Double Time* (ball starts faster),
- *Mirror Controls* (a brief control inversion at random times; telegraphed),
- *Portals* (ball teleports between two portals),
- *Speed Lanes* (zones that boost/slow the ball).
Make modifiers composable and ensure **no modifier makes a match unwinnable**. Always have the sim bot test that.

---

## 8. Bosses (3 total)

Each boss has multiple **phases**, a unique rule set, and a clear, learnable pattern. Boss target is scored by **depleting a boss health bar** (points = boss HP damage), not a first-to-N score, unless stated.

1. **Act 1 — THE CRT (Core Cabinet):** an arcade cabinet. Phase 1: normal Pong with a big paddle. Phase 2: it spawns screen-glitch bars (moving obstacles). Phase 3: it fires extra balls from the corners periodically.
2. **Act 2 — THE TWINS / THE PRISM:** two paddles that coordinate: one defends, one attacks with angled serves; the ball changes color/speed in "prism" phases and only certain colors can be scored. Teaches ball management.
3. **Act 3 — THE ARCHITECT (Final Boss):** rewrites the rules mid-fight: flips gravity, swaps your controls, turns your own upgrades against you for a phase, then a final pure-skill Pong duel at high speed with a shrinking arena.

Give each boss: an intro screen with a title card, escalating music intensity, screenshake on phase change, and a fair, readable tell before every big attack.

---

## 9. Meta-Progression

- **Shards** earned at the end of every run (more for better runs). Spend on permanent unlocks in a **Vault** screen: new loadouts, new upgrades added to the pool, starting-HP bonus (small, capped), cosmetic paddle/ball trails and colors, and Ascension levels.
- **Codex:** a screen listing every upgrade/opponent/boss discovered, with descriptions. Undiscovered entries show `???`.
- **Stats:** best run, wins, total points, fastest win, longest rally.
- Keep meta power gentle; skill and build choices must matter most.

---

## 10. UX, Screens and Feel

Scenes: **Title → New Run (loadout, seed, ascension) → Map → (Match | Shop | Event | Rest | Reward) → … → Boss → Victory/Game Over → Summary → Vault/Codex/Settings.**

- Pause menu with resume/settings/abandon run.
- Clear HUD: HP, coins, score, ability cooldown, upgrade icons (hover/tap for tooltip), boss bar, current modifier labels.
- Upgrade icons are generated procedurally (simple glyphs/shapes with a color per tag/rarity); all text is readable at phone size.
- **Tutorial:** a short, skippable guided first match explaining controls, HP and upgrades. Show a controls hint overlay on first run.
- **Accessibility:** colorblind-safe palette option, reduce-motion/screenshake toggle, adjustable volume, large-touch-target UI, pause on tab blur.
- **Performance:** 60 FPS on a mid-range phone. Cap particles (~400), pool objects, avoid per-frame allocations in hot loops, use cheap glow (layered strokes or `shadowBlur` sparingly; fall back if FPS drops, auto-detect with a quality setting).
- **Events (at least 12):** e.g. *Shady Vendor* (buy a cursed upgrade), *Broken Console* (gamble HP for an upgrade), *Old Champion* (duel for a relic), *Free Practice* (permanently +1 hit speed control), *Glitch* (duplicate or delete an upgrade).

---

## 11. `projectreport.md` — REQUIRED

Create and maintain `projectreport.md` throughout. It must contain, in this order:

1. **Summary** (what the game is, how to run it, current status).
2. **Decision Log:** every judgment call or deviation from this plan, as a dated entry: *Decision, Alternatives considered, Reason.* Write the entry when you make the decision.
3. **Architecture notes** (module map, event bus, how to add an upgrade/opponent/boss/modifier).
4. **Testing:** what is tested, how to run tests, results, known gaps. Include balance results from the simulation tool (win rates by act, average run length, upgrade pick/win rates).
5. **Bugs:** found and fixed, plus any known open issues.
6. **Content inventory** (counts of upgrades, opponents, modifiers, bosses, events, unlocks).
7. **Stretch / future ideas** not completed.

---

## 12. Milestones, Testing and Definition of Done

Work through milestones in order. Each ends with passing tests and a working, runnable game. Do not skip ahead if the current milestone is broken.

**M1: Foundation.** Project structure, game loop with fixed timestep, scaling, input (keyboard/mouse/touch), seeded RNG, config. *Accept:* a paddle moves smoothly in a scaled canvas on desktop and touch.

**M2: Core Pong.** Ball physics with swept collisions, paddle angles, speed ramp, scoring, serve, HP, simple AI, win/lose for a match, juice basics (shake, trail, particles, SFX). *Accept:* a full match is fun and fair; unit tests cover collisions, no tunneling at max speed, no stuck balls.

**M3: Run Skeleton.** Map generation, node scenes (match/shop/rest/event/reward), run state, coins, HP carry-over, game over and victory screens, save/load. *Accept:* a bot can complete (or lose) a full run without crashes.

**M4: Upgrade System.** Event bus, stat pipeline, 40+ upgrades with tests, reward/shop logic, tooltips, evolve at rest. *Accept:* each upgrade has a unit test proving its effect; upgrades combine without exceptions.

**M5: Opponents, Modifiers, Bosses.** All archetypes, modifiers and 3 bosses with phases. *Accept:* every opponent/modifier/boss is winnable by the sim bot at reasonable rates; no softlocks.

**M6: Meta and Polish.** Vault, unlocks, loadouts, ascension, codex, stats, music, tutorial, settings, accessibility, performance pass, visual polish. *Accept:* the game feels complete from first launch to credits.

**M7: Balance and Hardening.** Run `tools/simulate.js` over hundreds of seeded runs (bot skill levels low/medium/high). Tune so that: a medium-skill bot wins roughly **10-25%** of runs on Ascension 0, a high-skill bot **40-70%**, a low-skill bot rarely clears Act 2. Fix any upgrade with an outlier win rate. Fuzz test: random inputs, random upgrade combinations, extreme speeds, window resizes, rapid pause/resume. Fix every crash and console error.

### Testing requirements
- Unit tests (Node `node:test`) for: collision math, scoring, serve, RNG determinism, map generation validity (always connected), every upgrade's effect, shop/reward weighting, save/load round-trip, boss phase transitions.
- A **headless bot** (`tests/bot.js`) that plays matches using the real simulation with parameterized skill; use it for the balance tool and smoke tests.
- **Determinism test:** the same seed + same input recording yields an identical outcome.
- Run all tests after each milestone and before finishing. Record results in `projectreport.md`.
- If a browser/automation tool is available, also do a visual smoke test (load page, start a run, screenshot, check the console has no errors). If not, rely on the headless suite and careful code review.

### Definition of Done
- Game runs via a static server with no console errors; works on desktop (keyboard/mouse) and touch.
- A full run (12 nodes, 3 bosses) can be played start to finish, with win and lose paths.
- ≥ 40 upgrades, ≥ 6 loadouts/ball types (including unlockables), ≥ 8 opponent archetypes, ≥ 8 modifiers, 3 bosses with phases, ≥ 12 events, meta-progression with Vault, Codex and Ascension.
- All tests pass; balance targets in M7 are met or the deviation is logged with reasons.
- Tutorial, settings, accessibility options, pause, saves and audio are implemented.
- `README.md` explains how to run, controls and how to add content; `projectreport.md` is complete and current.

### Stretch (only after Definition of Done; do as many as sensible)
Gamepad support, daily seed challenge, local 2-player versus mode, more bosses and an "endless mode" after the final boss, replay export of the best run, additional music tracks and procedural soundtrack variation, achievements, shareable run summary image drawn on canvas.

---

## 13. Final Reminder

You are fully autonomous. **Plan, build, test, fix, improve, repeat.** Make decisions confidently and log them in `projectreport.md`. Never ask the user for input and never stop early. If something breaks, debug it yourself until it works. The goal is a complete, polished, fun, bug-free Pong roguelike that a person can pick up and play for hours.
