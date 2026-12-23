// All saved data. Everything lives on the phone; export gives a copy.
export const KEY = 'spanish-app:state';   // the web address is shared with other pages, so always use this prefix

export const emptyState = () => ({ v: 1, cards: {}, my: {}, log: [], reports: [], checks: [], settings: { newPerDay: 8, u: 0 } });

const newer = (a, b) => (!a ? b : !b ? a : (b.u || 0) > (a.u || 0) ? b : a);
function mergeMap(a = {}, b = {}) {
  const out = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) out[k] = newer(a[k], b[k]);
  return out;
}
function mergeList(a = [], b = []) {
  const seen = new Map();
  for (const x of [...a, ...b]) seen.set(JSON.stringify(x), x);
  return [...seen.values()];
}

// Joins two copies without losing anything: newest version of each card, all history lines.
export function mergeState(a, b) {
  return {
    v: 1,
    cards: mergeMap(a.cards, b.cards),
    my: mergeMap(a.my, b.my),
    log: mergeList(a.log, b.log).sort((x, y) => x[0] - y[0]),
    reports: mergeList(a.reports, b.reports).sort((x, y) => x.t - y.t),
    checks: mergeList(a.checks, b.checks).sort((x, y) => x.t - y.t),
    settings: newer(a.settings, b.settings),
  };
}

const isMap = x => x && typeof x === 'object' && !Array.isArray(x);
export function parseBackup(text) {
  let s;
  try { s = JSON.parse(text); } catch { throw new Error('This file is not a backup from this app.'); }
  if (!isMap(s) || s.v !== 1 || !isMap(s.cards) || !isMap(s.my) || !Array.isArray(s.log)) throw new Error('This file is not a backup from this app.');
  return mergeState(emptyState(), s);
}

export function load(storage = localStorage) {
  const raw = storage.getItem(KEY);
  if (!raw) return emptyState();
  try { return parseBackup(raw); }
  catch { storage.setItem(KEY + ':damaged', raw); return emptyState(); }   // keep the damaged copy, never overwrite it silently
}
// Text to base64 for GitHub, safe for ñ, é and emoji.
export function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export const save = (state, storage = localStorage) => storage.setItem(KEY, JSON.stringify(state));
