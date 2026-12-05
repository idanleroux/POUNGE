"""Run events — short risky choices at Event nodes."""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass
class EventChoice:
    id: str
    text: str
    effect: dict[str, Any]  # e.g. {"hp": -1, "upgrade": "wide_body", "coins": 20}
    requires: str | None = None  # upgrade id required to see this choice


@dataclass
class Event:
    id: str
    title: str
    text: str
    choices: list[EventChoice]


EVENTS: dict[str, Event] = {}


def register(e: Event) -> Event:
    EVENTS[e.id] = e
    return register


def get(uid: str) -> Event | None:
    return EVENTS.get(uid)


def all_events() -> list[Event]:
    return list(EVENTS.values())


register(Event(
    id="shady_vendor", title="Shady Vendor",
    text="A cloaked figure offers a cursed upgrade for half price... or a steal.",
    choices=[
        EventChoice(id="take_cursed", text="Take the cursed upgrade (-2 HP, +rare upgrade)",
                    effect={"hp": -2, "upgrade": "glass_cannon"}),
        EventChoice(id="pay_coins", text="Pay 30 coins for a common upgrade",
                    effect={"coins": -30, "upgrade": "wide_body"}),
        EventChoice(id="walk_away", text="Walk away", effect={}),
    ],
))
register(Event(
    id="broken_console", title="Broken Console",
    text="The cabinet sparks. Gamble 1 HP for a random upgrade, or lose 2 coins to shut it off.",
    choices=[
        EventChoice(id="gamble", text="Gamble 1 HP for an upgrade", effect={"hp": -1, "upgrade_random": True}),
        EventChoice(id="shut_off", text="Shut it off (-2 coins)", effect={"coins": -2}),
        EventChoice(id="ignore", text="Ignore it", effect={}),
    ],
))
register(Event(
    id="free_practice", title="Free Practice",
    text="A quiet corner to warm up. Heal 1 HP, no reward.",
    choices=[
        EventChoice(id="heal", text="Heal 1 HP", effect={"hp": 1}),
        EventChoice(id="skip", text="Move on", effect={}),
    ],
))
register(Event(
    id="old_champion", title="Old Champion",
    text="A retired champion offers a relic if you can best them in a practice rally.",
    choices=[
        EventChoice(id="duel", text="Duel for a relic (risk -1 HP)", effect={"hp": -1, "upgrade_random": True, "coins": 15}),
        EventChoice(id="decline", text="Decline", effect={}),
    ],
))
register(Event(
    id="glitch", title="Glitch",
    text="The screen flickers. Duplicate one upgrade... or delete a cursed one.",
    choices=[
        EventChoice(id="duplicate", text="Duplicate a random owned upgrade", effect={"upgrade_duplicate": True}),
        EventChoice(id="purge", text="Remove a cursed upgrade", effect={"upgrade_remove_cursed": True}),
        EventChoice(id="leave", text="Leave it alone", effect={}),
    ],
))

register(Event(
    id="mysterious_stranger", title="Mysterious Stranger",
    text="A cloaked figure offers you a random rare upgrade... for 15 coins.",
    choices=[
        EventChoice(id="buy", text="Pay 15 coins for a rare upgrade", effect={"coins": -15, "upgrade_rarity": "rare"}),
        EventChoice(id="decline", text="Decline", effect={}),
    ],
))

register(Event(
    id="shrine", title="Shrine of Pong",
    text="An ancient cabinet hums. Donate 20 coins to heal 3 HP, or leave empty-handed.",
    choices=[
        EventChoice(id="donate", text="Donate 20 coins, heal 3 HP", effect={"coins": -20, "hp": 3}),
        EventChoice(id="leave", text="Leave it alone", effect={}),
    ],
))

register(Event(
    id="broken_console", title="Broken Console",
    text="The cabinet sparks. Gamble 1 HP for a random upgrade, or lose 2 coins to shut it off.",
    choices=[
        EventChoice(id="gamble", text="Gamble 1 HP for an upgrade", effect={"hp": -1, "upgrade_random": True}),
        EventChoice(id="shut_off", text="Shut it off (-2 coins)", effect={"coins": -2}),
        EventChoice(id="ignore", text="Ignore it", effect={}),
    ],
))

register(Event(
    id="free_practice", title="Free Practice",
    text="A quiet corner to warm up. Heal 1 HP, no reward.",
    choices=[
        EventChoice(id="heal", text="Heal 1 HP", effect={"hp": 1}),
        EventChoice(id="skip", text="Move on", effect={}),
    ],
))

register(Event(
    id="old_champion", title="Old Champion",
    text="A retired champion offers a relic if you can best them in a practice rally.",
    choices=[
        EventChoice(id="duel", text="Duel for a relic (risk -1 HP)", effect={"hp": -1, "upgrade_random": True, "coins": 15}),
        EventChoice(id="decline", text="Decline", effect={}),
    ],
))

register(Event(
    id="shady_vendor", title="Shady Vendor",
    text="A cloaked figure offers a cursed upgrade for half price... or a steal.",
    choices=[
        EventChoice(id="take_cursed", text="Take the cursed upgrade (-2 HP, +rare upgrade)",
                    effect={"hp": -2, "upgrade": "glass_cannon"}),
        EventChoice(id="pay_coins", text="Pay 30 coins for a common upgrade",
                    effect={"coins": -30, "upgrade": "wide_body"}),
        EventChoice(id="walk_away", text="Walk away", effect={}),
    ],
))

register(Event(
    id="coin_flip", title="Coin Flip",
    text="Heads you gain 40 coins; tails you lose 1 HP. Flip?",
    choices=[
        EventChoice(id="flip", text="Flip the coin", effect={"gamble": True}),
        EventChoice(id="pass", text="Pass", effect={}),
    ],
))

register(Event(
    id="training_dummy", title="Training Dummy",
    text="Hit the dummy to gauge your power. Gain a small coin bonus for your next match.",
    choices=[
        EventChoice(id="practice", text="Practice (+coins next match)", effect={"coins_bonus": 10}),
        EventChoice(id="skip", text="Skip", effect={}),
    ],
))

register(Event(
    id="lost_relic", title="Lost Relic",
    text="You find a forgotten upgrade fragment. Add it to your pool, but it counts as cursed.",
    choices=[
        EventChoice(id="take", text="Take the fragment", effect={"upgrade": "glass_cannon", "hp": -1}),
        EventChoice(id="ignore", text="Leave it", effect={}),
    ],
))

register(Event(
    id="merchant", title="Traveling Merchant",
    text="Sells a single uncommon upgrade at a steep discount.",
    choices=[
        EventChoice(id="buy_uncommon", text="Buy uncommon upgrade (15 coins)", effect={"coins": -15, "upgrade_rarity": "uncommon"}),
        EventChoice(id="pass", text="Pass", effect={}),
    ],
))

register(Event(
    id="rest_stop", title="Rest Stop",
    text="A quiet place to catch your breath. Heal 2 HP, no other reward.",
    choices=[
        EventChoice(id="heal2", text="Heal 2 HP", effect={"hp": 2}),
        EventChoice(id="skip", text="Move on", effect={}),
    ],
))
