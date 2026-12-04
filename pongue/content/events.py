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
