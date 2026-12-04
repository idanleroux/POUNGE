// Persistence: localStorage with versioning, try/catch, in-memory fallback.

const STORAGE_VERSION = 1;
const PREFIX = 'pongue_';

let _memory = {}; // fallback when localStorage is unavailable

function _key(name) {
  return PREFIX + name;
}

function _readRaw(name) {
  try {
    const raw = localStorage.getItem(_key(name));
    if (raw === null) return null;
    return JSON.parse(raw);
  } catch (e) {
    return _memory[_key(name)] ?? null;
  }
}

function _writeRaw(name, value) {
  try {
    localStorage.setItem(_key(name), JSON.stringify(value));
    return true;
  } catch (e) {
    _memory[_key(name)] = value;
    return true;
  }
}

function _removeRaw(name) {
  try {
    localStorage.removeItem(_key(name));
  } catch (e) {
    delete _memory[_key(name)];
  }
}

export function load(name, fallback) {
  const raw = _readRaw(name);
  if (raw === null || raw === undefined) return fallback;
  // Version guard
  if (raw._v !== undefined && raw._v !== STORAGE_VERSION) {
    // migration could go here; for now reset to fallback
    return fallback;
  }
  return raw;
}

export function save(name, value) {
  const toStore = value;
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    toStore = { ...value, _v: STORAGE_VERSION };
  }
  return _writeRaw(name, toStore);
}

export function remove(name) {
  _removeRaw(name);
}

export function clearAll() {
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch (e) {
    // ignore
  }
  _memory = {};
}

export const STORAGE = {
  SETTINGS: 'settings',
  SAVE: 'save',
  META: 'meta',
  CODEX: 'codex',
};
