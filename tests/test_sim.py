"""M2: Core sim tests — collisions, determinism, scoring, stuck-ball prevention."""
from __future__ import annotations

from pongue.sim import Match, SeedableRandom
from pongue.sim import world
from pongue.sim.ball import Ball, Paddle
from pongue.sim.collisions import sweep_circle_aabb


def make_match(seed=12345, target_score=5, start_hp=5):
    return Match(seed=seed, target_score=target_score, start_hp=start_hp)


def test_determinism_same_seed_inputs():
    """Same seed + same input sequence must produce identical outcomes."""
    inputs = [{"target_y": 360.0}, {"target_y": 400.0}, {"target_y": 300.0}]

    def run(seed):
        m = Match(seed=seed, target_score=3, start_hp=3)
        snaps = []
        for inp in inputs:
            m.apply_input(inp)
            snaps.append(m.step(world.FIXED_DT * 5))
        return snaps

    a = run(12345)
    b = run(12345)
    assert a == b, "determinism violated: same seed/inputs diverged"


def test_different_seed_diverges():
    m1 = Match(seed=1, target_score=3, start_hp=3)
    m2 = Match(seed=2, target_score=3, start_hp=3)
    # Capture the first "play" snapshot for each; different serve angles
    # (different seeds) must produce different ball velocity.
    def first_play(m):
        for _ in range(400):
            m.apply_input({"target_y": m.ball.y})
            snap = m.step(world.FIXED_DT)
            if snap["phase"] == "play":
                return snap
        return None

    a = first_play(m1)
    b = first_play(m2)
    assert a is not None and b is not None, "ball never left serve"
    assert a["ball"]["vx"] != b["ball"]["vx"] or a["ball"]["vy"] != b["ball"]["vy"]


def test_no_tunneling_at_max_speed():
    """A ball at max speed moving straight at a paddle must collide, not pass through."""
    paddle = Paddle(world.PLAYER_PADDLE_X, 300.0, "left")
    ball = Ball(paddle.right + 1.0, paddle.center_y)
    ball.vx = world.MAX_SPEED
    ball.vy = 0.0
    ball.r = world.BALL_R

    toi = sweep_circle_aabb(
        ball.x, ball.y, ball.vx, ball.vy, ball.r,
        paddle.x, paddle.y, paddle.w, paddle.h, world.FIXED_DT,
    )
    assert toi is not None, "max-speed ball tunneled through the paddle (no TOI)"
    assert 0.0 <= toi <= world.FIXED_DT


def test_scoring_and_hp_decrement():
    m = make_match(seed=7, target_score=3, start_hp=3)
    initial_hp = m.hp
    conceded = 0
    for _ in range(400):
        # Place the ball just past the left edge so it concedes immediately.
        m.ball.x = -20.0
        m.ball.vx = -600.0
        m.ball.vy = 0.0
        m.ball.active = True
        m.phase = "play"
        snap = m.step(world.FIXED_DT)
        if snap["phase"] == "serve":
            conceded += 1
        if snap["phase"] == "gameover":
            break
    assert conceded >= 1
    assert m.hp <= initial_hp


def test_serve_starts_inactive_and_launches():
    m = make_match(seed=3)
    snap = m.snapshot()
    assert snap["phase"] == "serve"
    assert snap["ball"]["active"] is False
    for _ in range(200):
        m.apply_input({"target_y": m.ball.y})
        snap = m.step(world.FIXED_DT)
        if snap["phase"] == "play":
            break
    assert snap["phase"] == "play"
    assert snap["ball"]["active"] is True
    assert abs(snap["ball"]["vx"]) > 0


def test_game_over_on_hp_zero():
    m = make_match(seed=11, target_score=5, start_hp=1)
    for _ in range(400):
        m.ball.x = -20.0
        m.ball.vx = -600.0
        m.ball.vy = 0.0
        m.ball.active = True
        m.phase = "play"
        m.step(world.FIXED_DT)
        if m.phase == "gameover":
            break
    assert m.phase == "gameover"
    assert m.winner == "opponent"
    assert m.hp <= 0


def test_game_over_on_target_score():
    m = make_match(seed=13, target_score=1, start_hp=5)
    for _ in range(400):
        m.ball.x = world.ARENA_W + 20.0
        m.ball.vx = 600.0
        m.ball.vy = 0.0
        m.ball.active = True
        m.phase = "play"
        m.step(world.FIXED_DT)
        if m.phase == "gameover":
            break
    assert m.phase == "gameover"
    assert m.winner == "player"
    assert m.scores[0] >= m.target_score


def test_ai_runs_without_error():
    from pongue.sim.ai import OpponentAI

    ai = OpponentAI(reaction_delay_s=0.0, predict_bounces=True, max_speed=600.0)
    m = make_match(seed=5, start_hp=5)
    m.ai = ai
    for _ in range(int(world.SERVE_COUNTDOWN_S / world.FIXED_DT) + 5):
        m.step(world.FIXED_DT)
    for _ in range(120):
        m.apply_input({"target_y": 360.0})
        m.step(world.FIXED_DT)
        if m.phase == "gameover":
            break
    assert 0.0 <= m.opponent.y <= world.ARENA_H - m.opponent.h


def test_stuck_ball_nudged_out_of_paddle():
    """A ball overlapping a paddle gets nudged out rather than stuck."""
    m = Match(seed=1, start_hp=5)
    paddle = m.player
    # Ball overlapping the player paddle face, moving left into it.
    m.ball = Ball(paddle.x + paddle.w / 2.0, paddle.center_y)
    m.ball.vx = -200.0
    m.ball.vy = 0.0
    m.phase = "play"
    m.step(world.FIXED_DT)
    # Ball should be to the right of the paddle after the hit (bounced back).
    assert m.ball.x >= paddle.right + m.ball.r - 1.0


def test_min_horizontal_velocity_enforced():
    m = make_match(seed=2)
    for _ in range(int(world.SERVE_COUNTDOWN_S / world.FIXED_DT) + 10):
        m.step(world.FIXED_DT)
    for _ in range(120):  # 1 second of play
        if m.phase == "gameover":
            break
        m.apply_input({"target_y": m.ball.y})
        m.step(world.FIXED_DT)
        if m.ball.active and m.phase == "play":
            assert abs(m.ball.vx) >= 100.0, f"vertical stalk: vx={m.ball.vx}"
