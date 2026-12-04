"""M4: Run skeleton acceptance tests — full bot-driven run through services."""
from __future__ import annotations

from pongue.services import ProfileService, RunService
from pongue.repositories import build_repos
from pongue.run.map import generate_map, NODES_PER_ACT, BOSS, SHOP, REST


def test_full_bot_run_completes_or_loses_without_crash(app):
    # The `app` fixture (conftest) pushes an app context + temp SQLite DB.
    repos = build_repos(supabase_enabled=False)
    profile_svc = ProfileService(repos)
    run_svc = RunService(repos)
    profile = profile_svc.ensure_profile()
    run = run_svc.create_run(profile.id, seed="acceptance-1", loadout="classic", ascension=0)
    assert run.status == "active"

    final = None
    for _ in range(40):  # cap to avoid infinite loops
        final = run_svc.advance_node(run.id, bot_skill="medium")
        if final.get("run") and final["run"].status != "active":
            break
    assert final is not None
    assert final["run"].status in ("won", "lost"), final

    # Run persisted in the DB and resumable.
    persisted = run_svc.get_run(run.id)
    assert persisted is not None
    assert persisted.status in ("won", "lost")
    assert 0 <= persisted.node_index <= 12


def test_map_generation_validity():
    nodes = generate_map("seed-map-1")
    assert len(nodes) == 12
    # Exactly 3 bosses, one per act.
    bosses = [n for n in nodes if n["type"] == BOSS]
    assert len(bosses) == 3
    assert bosses[0]["index"] == 3
    assert bosses[1]["index"] == 7
    assert bosses[2]["index"] == 11
    # Each act has at least one shop and one reachable rest (excluding boss).
    for act in range(1, 4):
        start = (act - 1) * NODES_PER_ACT
        act_nodes = nodes[start:start + NODES_PER_ACT - 1]
        types = {n["type"] for n in act_nodes}
        assert SHOP in types, f"act {act} missing shop"
        assert REST in types, f"act {act} missing rest"
    # Node ids unique.
    ids = [n["id"] for n in nodes]
    assert len(set(ids)) == len(ids)
