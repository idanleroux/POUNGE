"""M5: upgrade tests — count, evolves, and every upgrade applies cleanly."""
from __future__ import annotations

from pongue.sim.match import Match
from pongue.sim import world
from pongue.content.upgrades import all_upgrades, get


def test_upgrade_count():
    assert len(all_upgrades()) >= 40


def test_evolves_targets_exist():
    for u in all_upgrades():
        if u.evolves_to:
            assert get(u.evolves_to) is not None, f"{u.id} evolves to missing {u.evolves_to}"


def test_every_upgrade_applies_to_match():
    """Creating a Match with each owned upgrade must not crash."""
    for u in all_upgrades():
        m = Match(seed=1, target_score=3, start_hp=3, upgrades={u.id: 1})
        # Step past serve and a little play; upgrades may alter speed/hooks.
        for _ in range(int(world.SERVE_COUNTDOWN_S / world.FIXED_DT) + 20):
            m.apply_input({"target_y": m.ball.y})
            m.step(world.FIXED_DT)
            if m.phase == "gameover":
                break
