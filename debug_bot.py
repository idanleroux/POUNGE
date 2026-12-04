from tests.bot import Bot
from pongue.sim import Match

for skill in ("low", "medium", "high"):
    bot = Bot(skill=skill, seed=7)
    outcomes = {"player": 0, "opponent": 0, "none": 0}
    for i in range(20):
        match = Match(seed=7 + i, target_score=5, start_hp=5)
        snap = bot.play(match, max_steps=2000)
        outcomes[snap.get("winner") or "none"] += 1
    print(skill, outcomes)
