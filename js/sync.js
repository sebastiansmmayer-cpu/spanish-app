// Private storage: the private GitHub repo spanish-data holds his own decks (decks/) and a copy of his progress (progress.json).
// The phone talks to it with a key that only works for that one repo. The key stays on the phone and is never in a backup copy.
import { app, persist, toast } from './ui.js';
import { mergeState, parseBackup, toBase64 } from './store.js';
import { parseDeck } from './session.js';
import { saveDeck, removeDeck } from './cards.js';

export const KEY_NAME = 'spanish-app:key', SAVED = 'spanish-app:synced';
const API = 'https://api.github.com';
// The app lives at <owner>.github.io, so the private repo is <owner>/spanish-data. Tests can set another one.
export const repo = () => localStorage.getItem('spanish-app:repo') || (location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] + '/spanish-data' : '');
export const hasKey = () => Boolean(localStorage.getItem(KEY_NAME));
export const lastSaved = () => Number(localStorage.getItem(SAVED)) || 0;

class Problem extends Error { constructor(status) { super('GitHub answered ' + status); this.status = status; } }
async function gh(path, { raw = false, method = 'GET', body } = {}) {
  const r = await fetch(`${API}/repos/${repo()}${path}`, {
    method, cache: 'no-store', body: body && JSON.stringify(body),
    headers: { Authorization: 'Bearer ' + localStorage.getItem(KEY_NAME), Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
  });
  if (r.status === 404 && method === 'GET') return null;
  if (!r.ok) throw new Problem(r.status);
  return raw ? r.text() : r.json();
}

// New or changed decks come in, decks deleted from the repo go away. Progress on them is kept either way.
async function syncDecks() {
  const list = ((await gh('/contents/decks')) || []).filter(f => f.type === 'file' && f.name.endsWith('.palabra.json'));
  let changed = false;
  for (const f of list) {
    if (app.decks.some(d => d.file === f.name && d.sha === f.sha)) continue;
    let deck;
    try { deck = { ...parseDeck(await gh('/contents/decks/' + encodeURIComponent(f.name), { raw: true })), file: f.name, sha: f.sha, cloud: true }; }
    catch (e) { if (e instanceof Problem) throw e; continue; }   // a broken file is skipped, the rest still loads
    await saveDeck(deck);
    app.decks = [...app.decks.filter(d => d.id !== deck.id), deck];
    changed = true;
  }
  for (const d of app.decks.filter(d => d.cloud && !list.some(f => f.name === d.file))) {
    await removeDeck(d.id); app.decks = app.decks.filter(x => x !== d); changed = true;
  }
  return changed;
}

// Both sides are joined (nothing is lost), then the result is written back if it differs.
async function syncProgress(retry = true) {
  const meta = await gh('/contents/progress.json');
  let theirs = '';
  if (meta) {
    theirs = await gh('/contents/progress.json', { raw: true });
    app.state = mergeState(app.state, parseBackup(theirs));
    persist();
  }
  const mine = JSON.stringify(app.state);
  if (meta && mine === JSON.stringify(parseBackup(theirs))) return;
  try {
    await gh('/contents/progress.json', { method: 'PUT', body: { message: 'Progress from the phone', content: toBase64(mine), ...(meta ? { sha: meta.sha } : {}) } });
  } catch (e) {
    if (retry && (e.status === 409 || e.status === 422)) return syncProgress(false);   // saved from somewhere else meanwhile: join again
    throw e;
  }
}

let running = null;
export function sync({ loud = false } = {}) {
  if (!hasKey() || !repo()) return Promise.resolve(false);
  if (running) return running;
  running = (async () => {
    try {
      const changed = await syncDecks();
      await syncProgress();
      localStorage.setItem(SAVED, Date.now());
      if (loud) toast('Saved in your private storage.');
      return changed;
    } catch (e) {
      if (e.status === 401 || e.status === 403) toast('The key for your private storage no longer works. Add a new one under Me.');
      else if (loud) toast(e instanceof Problem ? 'Saving failed. Please try again later.' : 'No internet right now. It saves next time.');
      return false;
    } finally { running = null; }
  })();
  return running;
}

// Checks a new key before keeping it.
export async function connect(key) {
  localStorage.setItem(KEY_NAME, key.trim());
  try {
    if (!(await gh(''))) throw new Problem(404);
    return true;
  } catch {
    localStorage.removeItem(KEY_NAME);
    return false;
  }
}
export function disconnect() { localStorage.removeItem(KEY_NAME); localStorage.removeItem(SAVED); }
