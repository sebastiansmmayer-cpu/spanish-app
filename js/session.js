// Decides what to practise today and when each word comes back.
import { fsrs, createEmptyCard, Rating } from './ts-fsrs.js';

const scheduler = fsrs({ enable_short_term: false, enable_fuzz: true, request_retention: 0.9, maximum_interval: 365 });
const GRADE = { again: Rating.Again, hard: Rating.Hard, good: Rating.Good, easy: Rating.Easy };
export const REVIEW_CAP = 40;

export const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const dayEnd = t => { const d = new Date(t); d.setHours(24, 0, 0, 0); return d.getTime(); };
export const isLearned = c => c.s >= 21;   // would be remembered for about 3 weeks

const pack = (c, first, now) => ({ due: +c.due, s: +c.stability.toFixed(4), d: +c.difficulty.toFixed(4), r: c.reps, l: c.lapses, st: c.state, last: +c.last_review, first, u: now });
const unpack = c => ({ ...createEmptyCard(new Date(c.first)), due: new Date(c.due), stability: c.s, difficulty: c.d, reps: c.r, lapses: c.l, state: c.st, last_review: new Date(c.last) });

export function review(state, id, grade, now = Date.now(), ms = 0) {
  const old = state.cards[id];
  const card = old ? unpack(old) : createEmptyCard(new Date(now));
  const next = scheduler.next(card, new Date(now), GRADE[grade]).card;
  state.cards[id] = pack(next, old ? old.first : now, now);
  state.log.push([now, id, GRADE[grade], ms]);
  return state.cards[id];
}

// My own words are ready to practise once they have a meaning.
export const myWords = state => Object.values(state.my).filter(w => !w.del);
export const ready = w => Boolean(w.en || w.de);
export function allWords(state, words) {
  const mine = myWords(state);
  const have = new Set(mine.map(w => w.id));
  return [...mine, ...words.filter(w => !have.has(w.id))];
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
