// Flashcards: the built-in deck, plus private decks loaded from a file. Loaded decks stay on this phone and are never uploaded.
import { app, h, btn, show, pageHead, openSheet, closeSheet, persist, toast } from './ui.js';
import { planCards, parseDeck } from './session.js';
import { start } from './play.js';

// ---------- Storage for loaded decks (too big for the normal storage) ----------
const db = () => new Promise((ok, no) => {
  const r = indexedDB.open('spanish-app-decks', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('decks', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function use(mode, act) {
  const d = await db();
  try {
    return await new Promise((ok, no) => { const t = d.transaction('decks', mode), r = act(t.objectStore('decks')); t.oncomplete = () => ok(r.result); t.onabort = t.onerror = () => no(t.error); });
  } finally { d.close(); }
}
export const loadDecks = () => use('readonly', s => s.getAll()).catch(() => []);
export const saveDeck = deck => use('readwrite', s => s.put(deck));
export const removeDeck = id => use('readwrite', s => s.delete(id));

// ---------- Page ----------
const ORDER = { auto: 'New: Spanish first. Known: English first', es: 'Always Spanish first', en: 'Always English first' };
export function cards() {
  const { state, decks } = app, order = state.settings.order || 'auto';
  const go = (deck, p) => start([...p.due, ...p.fresh].map(c => ({ type: 'flip', deck, c, english: order === 'en' || (order === 'auto' && Boolean(state.cards[`a:${deck.id}:${c.id}`])) })));
  const panel = deck => {
    const p = planCards(state, deck), n = p.due.length + p.fresh.length, more = planCards(state, deck, Date.now(), 10);
    return h('section', { class: deck.own ? 'card' : 'today' },
      h('p', { class: 'deck' }, deck.name),
      h('p', { class: 'small' }, `${p.known} of ${p.total} cards seen`),
      n ? btn(['Start', [p.due.length && `${p.due.length} to repeat`, p.fresh.length && `${p.fresh.length} new`].filter(Boolean).join(' · ')].join(': '), () => go(deck, p), 'main')
        : more.fresh.length ? btn(`Done for today. ${more.fresh.length} more?`, () => go(deck, more), 'main') : h('p', {}, 'All cards seen. Nothing to repeat today.'),
      deck.cloud ? h('p', { class: 'small soft' }, 'From your private storage') : deck.own && btn('Remove this deck', () => ask(deck), 'plain'));
  };
  const ask = deck => openSheet(h('h1', {}, 'Remove this deck?'), h('p', {}, `"${deck.name}" disappears from this phone. Your progress is kept, in case you load it again.`),
    btn('Remove', async () => {
      try { await use('readwrite', s => s.delete(deck.id)); app.decks = app.decks.filter(d => d !== deck); closeSheet(); cards(); toast('Deck removed.'); } catch { toast('That did not work. Please try again.'); }
    }, 'danger'), h('p'), btn('Keep it', closeSheet, 'main'));
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
  file.addEventListener('change', async () => {
    let deck;
    try { deck = parseDeck(await file.files[0].text()); } catch (e) { return toast(e.message); }
    try { await use('readwrite', s => s.put(deck)); } catch { return toast('The deck could not be saved on this phone.'); }
    app.decks = [...app.decks.filter(d => d.id !== deck.id), deck];
    if (location.hash === '#cards') cards();
    toast(`Loaded: ${deck.cards.length} cards.`);
  });
  const pick = h('select', { onchange: e => { state.settings = { ...state.settings, order: e.target.value, u: Date.now() }; persist(); cards(); } }, Object.entries(ORDER).map(([v, t]) => h('option', { value: v }, t)));
  pick.value = order;
  show(...pageHead('Cards', 'Flashcards like in Anki: think of the answer, turn the card, say how well you knew it.'),
    decks.map(panel), h('label', {}, 'Which side first?', pick),
    h('h2', {}, 'Your own Anki decks'),
    h('p', { class: 'soft' }, 'Decks in your private storage load by themselves (see Me). You can also load a deck file here; then it stays on this phone only.'),
    btn('Load a deck', () => file.click(), 'wide'), file);
}
