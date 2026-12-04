from pongue.sim import Match, world

m = Match(seed=99, target_score=5, start_hp=5)
# launch serve
for _ in range(150):
    m.step(world.FIXED_DT)
snap = m.snapshot()
print("after serve launch: phase", snap["phase"], "vx", snap["ball"]["vx"], "vy", snap["ball"]["vy"], "y", snap["ball"]["y"])

# play with player tracking the ball
for i in range(400):
    m.apply_input({"target_y": m.ball.y})
    snap = m.step(world.FIXED_DT)
    if i % 50 == 0 or snap["phase"] == "gameover":
        print(
            "tick",
            m.tick,
            "phase=" + snap["phase"],
            "ballx=%.0f" % snap["ball"]["x"],
            "vx=%.0f" % snap["ball"]["vx"],
            "vy=%.0f" % snap["ball"]["vy"],
            "scores=" + str(snap["scores"]),
            "hp=" + str(snap["hp"]),
        )
        if snap["phase"] == "gameover":
            break
print("FINAL winner", snap.get("winner"), "scores", snap.get("scores"), "hp", snap.get("hp"))
