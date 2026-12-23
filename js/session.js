// Decides what to practise today and when each word comes back.
import { fsrs, createEmptyCard, Rating } from './ts-fsrs.js';

const scheduler = fsrs({ enable_short_term: false, enable_fuzz: true, request_retention: 0.9, maximum_interval: 365 });
const GRADE = { again: Rating.Again, hard: Rating.Hard, good: Rating.Good, easy: Rating.Easy };
export const REVIEW_CAP = 40;

export const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const dayEnd = t => { const d = new Date(t); d.setHours(24, 0, 0, 0); return d.getTime(); };
export const isLearned = c => c.s >= 21;   // would be remembered for about 3 weeks

const pack = (c, first, now, g) => ({ due: +c.due, s: +c.stability.toFixed(4), d: +c.difficulty.toFixed(4), r: c.reps, l: c.lapses, st: c.state, last: +c.last_review, first, u: now, g });
const unpack = c => ({ ...createEmptyCard(new Date(c.first)), due: new Date(c.due), stability: c.s, difficulty: c.d, reps: c.r, lapses: c.l, state: c.st, last_review: new Date(c.last) });

export function review(state, id, grade, now = Date.now(), ms = 0) {
  const old = state.cards[id];
  const card = old ? unpack(old) : createEmptyCard(new Date(now));
  const next = scheduler.next(card, new Date(now), GRADE[grade]).card;
  state.cards[id] = pack(next, old ? old.first : now, now, GRADE[grade]);
  state.log.push([now, id, GRADE[grade], ms]);
  return state.cards[id];
}

export const vocabId = w => 'v:' + w.id.slice(2);

// My own words are ready to practise once they have a meaning.
export const myWords = state => Object.values(state.my).filter(w => !w.del);
export const ready = w => Boolean(w.en || w.de);
export function allWords(state, words) {
  const mine = myWords(state);
  const have = new Set(mine.map(w => w.id));
  // Harder words (set c1) are first learned in Vocabulary and turn up as sentences from the next day on.
  const today = dayStart(Date.now());
  const met = w => { const c = state.cards[vocabId(w)]; return c && c.first < today; };
  const rest = words.filter(w => !have.has(w.id));
  return [...mine, ...rest.filter(w => w.set === 'c1' && (met(w) || state.cards[w.id])), ...rest.filter(w => w.set !== 'c1')];
}

// Fewer or no new words when reviews pile up.
export const newAllowance = (perDay, due) => due > 60 ? 0 : due > 40 ? Math.ceil(perDay / 2) : perDay;

export function plan(state, words, now = Date.now(), extra = 0) {
  const all = allWords(state, words).filter(ready);
  const end = dayEnd(now), start = dayStart(now);
  const due = all.filter(w => state.cards[w.id] && state.cards[w.id].due < end).sort((a, b) => state.cards[a.id].due - state.cards[b.id].due);
  const startedToday = all.filter(w => state.cards[w.id] && state.cards[w.id].first >= start).length;
  const room = Math.max(0, newAllowance(state.settings.newPerDay, due.length) - startedToday) + extra;
  const fresh = all.filter(w => !state.cards[w.id]).slice(0, room);
  return { reviews: due.slice(0, REVIEW_CAP), waiting: Math.max(0, due.length - REVIEW_CAP), fresh };
}

// Each new word is shown first, then asked a few cards later.
export function buildQueue({ reviews, fresh }) {
  const q = reviews.map(w => ({ type: 'ask', w }));
  const step = Math.max(1, Math.floor(q.length / Math.max(1, fresh.length)));
  const groups = [];
  for (let i = 0; i < fresh.length; i += 4) groups.push(fresh.slice(i, i + 4));
  let at = 0;
  for (const g of groups) {
    const block = [...g.map(w => ({ type: 'meet', w })), ...g.map(w => ({ type: 'ask', w, fresh: true }))];
    at = Math.min(q.length, at + step * 2);
    q.splice(at, 0, ...block); at += block.length;
  }
  return q;
}

export function stats(state, words, now = Date.now()) {
  const all = allWords(state, words);
  const cards = all.map(w => state.cards[w.id]).filter(Boolean);
  const days = {};
  for (const [t] of state.log) { const d = dayStart(t); days[d] = (days[d] || 0) + 1; }
  const month = state.log.filter(l => l[0] > now - 30 * 864e5);
  return {
    total: all.length, started: cards.length, learned: cards.filter(isLearned).length,
    today: days[dayStart(now)] || 0, days,
    rate: month.length ? Math.round(100 * month.filter(l => l[2] > 1).length / month.length) : null,
  };
}

// ---------- The other parts of the app ----------
// The first letter of an id says where it belongs.
export const PART = { w: 'sentences', v: 'vocab', g: 'grammar', k: 'conj', r: 'sound', a: 'cards', m: 'mexico' };
export function todayByPart(state, now = Date.now()) {
  const out = { sentences: 0, vocab: 0, grammar: 0, conj: 0, sound: 0, cards: 0, mexico: 0 }, start = dayStart(now);
  for (const [t, id] of state.log) if (t >= start && PART[id[0]]) out[PART[id[0]]]++;
  return out;
}

// Days in a row with at least one answer. Today doesn't break the streak until it's over.
export function streak(state, now = Date.now()) {
  const days = new Set(state.log.map(l => dayStart(l[0])));
  const before = t => { const d = new Date(t); d.setDate(d.getDate() - 1); return d.getTime(); };
  const run = t => { let n = 0; while (days.has(t)) { n++; t = before(t); } return n; };
  const today = dayStart(now);
  let best = 0;
  for (const d of days) { const next = new Date(d); next.setDate(next.getDate() + 1); if (!days.has(next.getTime())) best = Math.max(best, run(d)); }
  return { now: run(days.has(today) ? today : before(today)), best, today: days.has(today) };
}

const isDue = (state, id, now) => state.cards[id] && state.cards[id].due < dayEnd(now);
export function shuffle(list, rnd = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function planVocab(state, words, now = Date.now(), size = 10) {
  const c1 = words.filter(w => w.set === 'c1');
  return { fresh: c1.filter(w => !state.cards[vocabId(w)]).slice(0, size), due: c1.filter(w => isDue(state, vocabId(w), now)).slice(0, 15), known: c1.filter(w => state.cards[vocabId(w)]).length, total: c1.length };
}
// Words with a meaning in common (acarrear, conllevar) must never compete in one question.
const senses = w => (w.en + ', ' + w.de).toLowerCase().replace(/\([^)]*\)/g, ' ').match(/[a-zäöüß]{4,}/g) ?? [];
export const overlap = (a, b) => { const s = new Set(senses(a)); return senses(b).some(x => s.has(x)); };
// Two answers, one of them wrong. Wrong ones come from the same kind of word, so they look plausible.
export function swipeQuestion(w, pool, rnd = Math.random) {
  const fair = pool.filter(x => x.id !== w.id && !overlap(x, w)), same = fair.filter(x => x.pos === w.pos), others = same.length > 2 ? same : fair;
  const wrong = others[Math.floor(rnd() * others.length)], toEnglish = rnd() < 0.6;
  const side = x => toEnglish ? x.en : x.w, right = rnd() < 0.5 ? 'left' : 'right';
  return { prompt: toEnglish ? w.w : w.en, toEnglish, right, left: side(right === 'left' ? w : wrong), rightText: side(right === 'right' ? w : wrong) };
}

// ---------- Flashcards ----------
export const cardId = (deck, c) => `a:${deck.id}:${c.id}`;
export function planCards(state, deck, now = Date.now(), extra = 0, perDay = 10) {
  const at = c => state.cards[cardId(deck, c)], start = dayStart(now);
  const due = deck.cards.filter(c => at(c) && at(c).due < dayEnd(now)).sort((a, b) => at(a).due - at(b).due);
  const seen = deck.cards.filter(at), today = seen.filter(c => at(c).first >= start).length;
  const room = Math.max(0, newAllowance(perDay, due.length) - today) + extra;
  return { due: due.slice(0, REVIEW_CAP), fresh: deck.cards.filter(c => !at(c)).slice(0, room), known: seen.length, total: deck.cards.length };
}
// Checks a deck file made by tools/convert_deck.mjs. Everything in it is treated as plain text.
export function parseDeck(text) {
  const no = () => { throw new Error('This file is not a deck for this app.'); };
  let d; try { d = JSON.parse(text); } catch { no(); }
  if (d?.palabraDeck !== 1 || !/^[a-z0-9-]{1,60}$/.test(d.id) || d.id === 'base' || typeof d.name !== 'string' || !Array.isArray(d.cards)) no();
  const s = (x, n) => typeof x === 'string' ? x.slice(0, n) : '', seen = new Set(), cards = [];
  for (const c of d.cards) {
    const card = { id: s(c?.id, 80), w: s(c?.w, 600), en: s(c?.en, 1500), ex: s(c?.ex, 1000), exEn: s(c?.exEn, 1000) };
    if (!card.id || !card.w || seen.has(card.id)) continue;
    seen.add(card.id); cards.push(card);
  }
  if (!cards.length) no();
  return { id: d.id, name: d.name.slice(0, 80) || 'My deck', own: true, cards };
}

// Due questions first, then new ones, then the shakiest.
export function pickDrills(state, drills, now = Date.now(), size = 8) {
  const c = d => state.cards[d.id];
  const due = drills.filter(d => isDue(state, d.id, now)), fresh = drills.filter(d => !c(d));
  const rest = drills.filter(d => c(d) && !isDue(state, d.id, now)).sort((a, b) => c(a).s - c(b).s);
  return [...due, ...fresh, ...rest].slice(0, size);
}
export const dueDrills = (state, drills, now = Date.now()) => drills.filter(d => isDue(state, d.id, now));
export const topicProgress = (state, drills) => drills.length ? drills.filter(d => state.cards[d.id]?.g > 1).length / drills.length : 0;
export const nextTopic = (state, topics) => topics.find(t => topicProgress(state, t.drills) < 0.8) || topics.find(t => topicProgress(state, t.drills) < 1) || topics[0];

// ---------- México ----------
// Due questions first, then new ones taken in turn from each theme, so every day has a mix.
export function planMexico(state, qs, now = Date.now(), size = 5) {
  const due = qs.filter(q => isDue(state, q.id, now)).sort((a, b) => state.cards[a.id].due - state.cards[b.id].due);
  const start = dayStart(now), today = qs.filter(q => state.cards[q.id]?.first >= start).length;
  const groups = [...new Set(qs.map(q => q.group))].map(g => qs.filter(q => q.group === g && !state.cards[q.id]));
  const fresh = [];
  for (let i = 0; fresh.length < Math.max(0, size - today) && groups.some(g => g.length > i); i++) for (const g of groups) if (g[i]) fresh.push(g[i]);
  return { due: due.slice(0, 20), fresh: fresh.slice(0, Math.max(0, size - today)), known: qs.filter(q => state.cards[q.id]).length, total: qs.length };
}
// A practice exam like the real one: 10 questions, mixed across all themes.
export function examQuestions(qs, size = 10, rnd = Math.random) {
  const groups = shuffle([...new Set(qs.map(q => q.group))], rnd).map(g => shuffle(qs.filter(q => q.group === g), rnd)), out = [];
  for (let i = 0; out.length < size && groups.some(g => g[i]); i++) for (const g of groups) if (g[i] && out.length < size) out.push(g[i]);
  return shuffle(out, rnd);
}
export const groupProgress = (state, qs) => qs.length ? qs.filter(q => state.cards[q.id]?.g > 1).length / qs.length : 0;

export const conjId = (inf, t, p) => `k:${inf}:${t}:${p}`;
export function pickConj(state, verbs, tenses, now = Date.now(), size = 10, rnd = Math.random) {
  const due = [], fresh = [];
  for (const v of verbs) for (const t of tenses) for (let p = 0; p < 5; p++) {
    const id = conjId(v.inf, t, p), q = { id, inf: v.inf, en: v.en, t, p };
    if (isDue(state, id, now)) due.push(q); else if (!state.cards[id]) fresh.push(q);
  }
  const out = shuffle(due, rnd).slice(0, Math.ceil(size * 0.7)), used = new Set(out.map(q => q.inf));
  for (const q of shuffle(fresh, rnd)) { if (out.length >= size) break; if (!used.has(q.inf)) { used.add(q.inf); out.push(q); } }
  return shuffle(out, rnd);
}

// The mistake diary: which topics and tenses went wrong most often lately.
export function weakSpots(state, now = Date.now(), days = 30) {
  const n = {};
  for (const [t, id, grade] of state.log) {
    if (grade !== 1 || t < now - days * 864e5 || (id[0] !== 'g' && id[0] !== 'k')) continue;
    const key = id[0] === 'g' ? 'g:' + id.split(':')[1] : 'k:' + id.split(':')[2];
    n[key] = (n[key] || 0) + 1;
  }
  return Object.entries(n).sort((a, b) => b[1] - a[1]).map(([key, count]) => ({ key, count }));
}
