"""Event bus + simulation events.

The match emits events (hit, wall, score, serve, ...). Listeners (the server
for snapshots/audio, later upgrades for hooks) subscribe here. Events are pure
data: no game logic.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Callable

EventHandler = Callable[["Event"], None]


@dataclass
class Event:
    type: str
    tick: int
    data: dict[str, Any] = field(default_factory=dict)


class EventBus:
    """Simple publish/subscribe event bus.

    Handlers are called synchronously when an event is published. Keep handlers
    fast and side-effect limited to recording / triggering client-facing juice.
    """

    def __init__(self) -> None:
        self._handlers: dict[str, list[EventHandler]] = {}

    def subscribe(self, event_type: str, handler: EventHandler) -> None:
        self._handlers.setdefault(event_type, []).append(handler)

    def publish(self, event_type: str, tick: int, **data: Any) -> Event:
        event = Event(type=event_type, tick=tick, data=data)
        for handler in self._handlers.get(event_type, ()):
            try:
                handler(event)
            except Exception:
                # Never let a listener break the simulation.
                pass
        return event

    def published(self) -> list[Event]:
        return []


__all__ = ["EventBus", "Event", "EventHandler"]
