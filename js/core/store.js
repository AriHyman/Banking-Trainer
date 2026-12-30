// Saved progress. Lives in localStorage when it can, in memory when it cannot (private mode, blocked storage, node).
import { useState, useEffect } from '../vendor/preact.js';

export const KEY = 'banking-trainer-v1';
const MAX_IMPORT = 5_000_000;
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const emptyState = () => ({ v: 1, xp: 0, days: {}, goal: 50, lessons: {}, srs: {}, recite: {}, calib: { sure: [0, 0], think: [0, 0], guess: [0, 0] }, deals: {}, sims: {}, games: {}, prefs: {} });

// ---------- sanitizing: never trust what is in storage or in an imported file
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const num = (x, lo, hi, fallback) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : fallback);
const int = (x, lo, hi, fallback) => Math.round(num(x, lo, hi, fallback));
const TIME = 8.64e15, COUNT = 1e9;
/** Rebuild a record keeping only sane ids whose value `read` accepts (undefined = drop). */
function record(x, read, okKey = (k) => /^[\w:.-]{1,100}$/.test(k)) {
  const out = {};
  for (const [k, v] of Object.entries(obj(x))) {
    if (BAD_KEYS.has(k) || !okKey(k)) continue;
    const r = read(v);
    if (r !== undefined) out[k] = r;
  }
  return out;
}
const isDay = (k) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(k); if (!m) return false; const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3])); return d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3]; };
/** Plain JSON only, limited depth and length, for the free-form parts (games, prefs). */
function plain(x, depth = 4) {
  if (x === null || typeof x === 'boolean') return x;
  if (typeof x === 'number') return Number.isFinite(x) ? x : undefined;
  if (typeof x === 'string') return x.slice(0, 2000);
  if (typeof x !== 'object' || depth === 0) return undefined;
  if (Array.isArray(x)) return x.slice(0, 500).map((v) => plain(v, depth - 1)).filter((v) => v !== undefined);
  return record(x, (v) => plain(v, depth - 1), (k) => k.length <= 100);
}
/** Any value in, a valid state out. Unknown top-level fields are dropped. */
export function sanitize(raw) {
  const s = obj(raw), base = emptyState();
  const pair = (p) => { const n = int(p?.[0], 0, COUNT, 0); return [n, int(p?.[1], 0, n, 0)]; };
  const isObj = (f) => (v) => (v && typeof v === 'object' && !Array.isArray(v) ? f(v) : undefined);
  return {
    ...base,
    xp: int(s.xp, 0, COUNT, 0),
    days: record(s.days, (v) => { const n = int(v, 0, COUNT, 0); return n || undefined; }, isDay),
    goal: int(s.goal, 10, 1000, 50),
    lessons: record(s.lessons, isObj((v) => ({ done: v.done === true, best: num(v.best, 0, 1, 0), at: num(v.at, 0, TIME, 0) }))),
    srs: record(s.srs, isObj((v) => (Number.isFinite(v.due) ? { due: num(v.due, 0, TIME, 0), ivl: num(v.ivl, 0, 180, 0), ease: num(v.ease, 1.3, 2.8, 2.3), reps: int(v.reps, 0, COUNT, 0), lapses: int(v.lapses, 0, COUNT, 0) } : undefined))),
    recite: record(s.recite, isObj((v) => ({ level: int(v.level, 0, 4, 0), last: num(v.last, 0, TIME, 0) }))),
    calib: { sure: pair(s.calib?.sure), think: pair(s.calib?.think), guess: pair(s.calib?.guess) },
    deals: record(s.deals, (v) => (v === true ? true : undefined)),
    sims: record(s.sims, isObj((v) => ({ ...plain(v), best: num(v.best, 0, COUNT, 0) }))),
    games: record(s.games, (v) => plain(v)),
    prefs: record(s.prefs, (v) => plain(v)),
  };
}

// ---------- storage
const storage = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };
let persistent = true;
function read() {
  try {
    const text = storage()?.getItem(KEY);
    return text ? sanitize(JSON.parse(text)) : emptyState();
  } catch { return emptyState(); }
}
function write() {
  try { const s = storage(); if (!s) { persistent = false; return; } s.setItem(KEY, JSON.stringify(state)); persistent = true; } catch { persistent = false; }
}
let state = read();
const listeners = new Set();
const emit = () => [...listeners].forEach((f) => { try { f(state); } catch (e) { console.error(e); } });

export const getState = () => state;
/** False when progress will be lost on reload, so the UI can say so. Known after the first save. */
export const isPersistent = () => persistent;
/**
 * Change the state. `fn` gets a private copy: edit it in place, or return a whole new state.
 * Returns the new state. If `fn` throws, nothing changes.
 */
export function update(fn) {
  const draft = structuredClone(state), out = fn(draft);
  // Only a full state counts as a return value, so `s => s.xp += 5` works too.
  state = out && typeof out === 'object' && out.v === 1 && out.srs ? out : draft;
  write();
  emit();
  return state;
}
/** @returns {() => void} unsubscribe */
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
/** Preact hook. `useStore()` gives the whole state, `useStore(s => s.xp)` a slice. */
export function useStore(select = (s) => s) {
  const [snap, set] = useState(state);
  useEffect(() => { set(state); return subscribe(set); }, []);
  return select(snap);
}
export const exportState = () => JSON.stringify(state, null, 2);
/** Replace progress with an exported file's text. Never throws. @returns {{ok:true}|{ok:false, error:string}} */
export function importState(json) {
  let raw;
  try {
    if (typeof json === 'string' && json.length > MAX_IMPORT) return { ok: false, error: 'That file is too large to be a progress backup.' };
    raw = typeof json === 'string' ? JSON.parse(json) : json;
  } catch { return { ok: false, error: 'That file is not valid JSON.' }; }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.v !== 1 || typeof raw.xp !== 'number' || !raw.lessons || !raw.srs) return { ok: false, error: 'That file is not a Banking Trainer backup.' };
  state = sanitize(raw);
  write();
  emit();
  return { ok: true };
}
export function resetState() { state = emptyState(); write(); emit(); return state; }

// Keep two open tabs in step, so one does not overwrite the other's progress.
globalThis.addEventListener?.('storage', (e) => { if (e.key === KEY || e.key === null) { state = read(); emit(); } });
