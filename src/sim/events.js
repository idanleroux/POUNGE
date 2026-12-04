// Tiny publish/subscribe event bus used by the simulation so upgrades can
// hook into gameplay events without the world special-casing each one.

export class EventBus {
  constructor() {
    this._listeners = {};
  }

  on(type, fn) {
    (this._listeners[type] = this._listeners[type] || []).push(fn);
    return { type, fn };
  }

  off(sub) {
    const list = this._listeners[sub.type];
    if (!list) return;
    const i = list.indexOf(sub.fn);
    if (i >= 0) list.splice(i, 1);
  }

  emit(type, data) {
    const list = this._listeners[type];
    if (!list) return;
    // copy so listeners can safely unsubscribe during iteration
    for (const fn of list.slice()) fn(data);
  }

  clear() {
    this._listeners = {};
  }
}
