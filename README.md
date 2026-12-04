# PONGUE — A Pong Roguelike

Single-player roguelike built on Pong. Neon vector / synthwave aesthetic, all art drawn with code, zero dependencies.

## Install from ZIP (no git required)

If you downloaded the repository as a ZIP from GitHub:

1. **Download** the ZIP from the GitHub repo page (Code → Download ZIP) and extract it to a folder.
2. **Open a terminal** in that folder (the one containing `index.html`).
3. **Run it** using one of these methods:

   **Option A — Python static server (recommended, works everywhere):**
   ```
   python3 -m http.server 8000
   # then open http://localhost:8000 in your browser
   ```
   (On Windows, `python` may work instead of `python3`.)

   **Option B — Node.js:**
   ```
   npx http-server -p 8000
   # then open http://localhost:8000
   ```

   **Option C — One-click Windows launcher (easiest):**
   Double-click `run.bat` (or right-click `run.ps1` → "Run with PowerShell"). It starts a local server and opens the game in your browser automatically.

   **Option D — Open directly (no server):**
   Just double-click `index.html` to open it in your browser. All paths are relative, so it works from the file system. Audio starts on the first keypress/mouse click.

## How to run (short version)

- `./serve.sh`  (then open http://localhost:8000)
- or `python3 -m http.server 8000`
- or open `index.html` directly

No build step, no bundler, no npm dependencies. Vanilla JavaScript ES modules.

## Controls

- **Move paddle:** W/S or Up/Down (keyboard), mouse Y, or drag on the left half (touch)
- **Ability:** Space / click / on-screen ability button
- **Pause:** Esc
- **Menu confirm/back:** Enter / Backspace

## Project structure

```
index.html        entry point
serve.sh          local dev server
README.md         this file
plan.md           build plan (from downloads)
projectreport.md  decision log + progress report
src/
  main.js         bootstrap, fixed-timestep loop, scaling, scene manager
  config.js       all tunable numbers
  rng.js          seeded PRNG (mulberry32)
  input.js        keyboard/mouse/touch/gamepad -> abstract intents
  audio.js        procedural WebAudio SFX + music
  save.js         localStorage persistence (versioned, try/catch)
  sim/            pure game logic (world, ball, paddle, collisions, AI, effects)
  render/         draw helpers, particles, shake, glow, UI widgets
  content/        upgrades, ball types, opponents, bosses, modifiers, events, unlocks
  run/            run state, map generation, shop, rewards, meta-progression
  scenes/         title, map, match, reward, shop, event, rest, gameover, victory, settings, codex, vault, summary, newrun, tutorial, pause
tests/            node:test unit tests + headless bot
tools/
  simulate.js     balance / crash simulation over many seeded runs
```

## Adding content

- **Upgrade:** add an entry to `src/content/upgrades.js` with `id, name, description, rarity, tags, stackable, maxStacks, hooks`. Hooks run on the simulation event bus (`onHit`, `onScore`, `onConceded`, `onServe`, `onTick`, `onAbility`, `modifyStats`).
- **Opponent:** add to `src/content/opponents.js` (AI params + personality).
- **Modifier:** add to `src/content/modifiers.js`.
- **Boss:** add to `src/content/bosses.js` (phases + unique rules).
- **Event:** add to `src/content/events.js`.
- **Ball type / loadout:** add to `src/content/ballTypes.js`.

## Testing

Unit tests run in Node with the built-in `node:test` and `assert` (no installs):

```
node tests/
```

Logic is kept separate from rendering/DOM so it runs headless. A headless bot (`tests/bot.js`) plays matches for balance testing, and `tools/simulate.js` runs many seeded runs.

## Save data

Settings, meta-progression, unlocks, and best runs are stored in `localStorage` (keyed `pongue_*`), versioned, with an in-memory fallback.

## Troubleshooting

- **Audio doesn't play:** Browsers block audio until you interact with the page. Press any key, click, or tap once, then audio starts automatically.
- **Blank / black screen on direct file open:** Some browsers restrict ES modules when opening `file://` URLs. Use a static server (Option A or B) if the game doesn't load.
- **Looks squashed on mobile:** Rotate your device to landscape. A "rotate device" hint appears in portrait on small screens.
- **Save data not persisting:** Private/incognito mode or blocked `localStorage` falls back to in-memory only (progress resets when you close the tab).

## Controls

- **Move paddle:** W/S or Up/Down (keyboard), mouse Y, or drag on the left half (touch)
- **Ability:** Space / click / on-screen ability button
- **Pause:** Esc
- **Menu confirm/back:** Enter / Backspace
