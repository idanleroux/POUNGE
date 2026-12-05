"""Headless balance / crash runner (M8).

Runs hundreds of seeded full runs headlessly (no sleeping, no sockets, no web
layer) and reports win rates, average run length, crashes, and act progress.
Used to tune so that on Ascension 0:

  * a medium bot wins ~10-25% of runs
  * a high-skill bot wins ~40-70%
  * a low-skill bot rarely clears Act 2

Usage:
    PYTHONPATH=. python tools/simulate.py [--count 200] [--skill medium]
"""
from __future__ import annotations

import argparse
import time

from pongue import create_app
from pongue.extensions import db
from pongue.services import ProfileService, RunService
from pongue.repositories import build_repos
from pongue.sim.bot import Bot


def simulate(count: int = 200, skill: str = "medium", seed_base: int = 0):
    app = create_app("testing")
    with app.app_context():
        repos = build_repos(supabase_enabled=False)
        profile_svc = ProfileService(repos)
        run_svc = RunService(repos)
        profile = profile_svc.ensure_profile()

        bot = Bot(skill=skill)
        wins = 0
        losses = 0
        crashes = 0
        total_nodes = 0
        max_act_reached = {1: 0, 2: 0, 3: 0, 4: 0}
        total_coins = 0
        start = time.time()

        for i in range(count):
            seed = f"sim-{seed_base}-{i}"
            max_act = 1
            # Start each run with a clean session (avoid identity-map bloat over
            # many runs in one process).
            db.session.rollback()
            db.session.expunge_all()
            try:
                run = run_svc.create_run(
                    profile.id, seed=seed, loadout="classic", ascension=0
                )
                while True:
                    outcome = run_svc.advance_node(run.id, bot_skill=skill)
                    run_summary = outcome.get("run")
                    if run_summary is None:
                        break
                    total_nodes += 1
                    max_act = max(max_act, run_summary.act)
                    if run_summary.status != "active":
                        break
                if run_summary and run_summary.status == "won":
                    wins += 1
                else:
                    losses += 1
                total_coins += run_summary.coins if run_summary else 0
                max_act_reached[max_act] += 1
            except Exception as e:  # pragma: no cover - crash logging
                crashes += 1
                if crashes <= 8:
                    import traceback

                    print(f"CRASH on seed {seed}:")
                    traceback.print_exc()

        elapsed = time.time() - start
        win_rate = wins / count if count else 0
        print(
            f"\n=== Balance simulation: {count} runs, {skill} bot, "
            f"seed base {seed_base} ==="
        )
        print(f"wins={wins}  losses={losses}  crashes={crashes}")
        print(f"win rate: {win_rate:.1%}")
        print(f"avg nodes cleared per run: {total_nodes / count:.1f}")
        print(f"avg coins per run: {total_coins / count:.0f}")
        print(f"max act reached: {max_act_reached}")
        print(f"elapsed: {elapsed:.1f}s ({count/elapsed:.0f} runs/s)")
        return win_rate, crashes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--count", type=int, default=200)
    ap.add_argument("--skill", choices=["low", "medium", "high"], default="medium")
    ap.add_argument("--seed-base", type=int, default=0)
    args = ap.parse_args()
    simulate(args.count, args.skill, args.seed_base)


if __name__ == "__main__":
    main()
