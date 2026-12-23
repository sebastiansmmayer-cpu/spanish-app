// Start pages for Vocabulary, Grammar and Conjugation.
import { app, h, btn, icon, show, pageHead, openSheet, closeSheet, persist, toast, speaker } from './ui.js';
import { plan, buildQueue, planVocab, shuffle, pickDrills, dueDrills, topicProgress, nextTopic, pickConj, planMexico, examQuestions, groupProgress } from './session.js';
import { VERBS, TENSES } from './conjugate.js';
import { start, ruleCard, table } from './play.js';

// ---------- Sentences ----------
export function startSentences() {
  const queue = buildQueue(plan(app.state, app.words));
  start(queue.length ? queue : buildQueue(plan(app.state, app.words, Date.now(), 8)));
}

// ---------- Vocabulary ----------
export function vocab() {
  const p = planVocab(app.state, app.words), pool = app.words.filter(w => w.set === 'c1');
  const quiz = list => shuffle(list).map(w => ({ type: 'swipe', w, pool }));
  const go = () => start([...p.fresh.map((w, i) => ({ type: 'learn', w, n: i + 1, of: p.fresh.length })), ...quiz([...p.fresh, ...p.due.slice(0, 5)])]);
  show(...pageHead('Vocabulary', 'Harder words for C1: learn 10, then swipe to the right answer.'),
    h('section', { class: 'today' }, h('div', { class: 'nums' }, h('div', {}, h('b', {}, p.known), `of ${p.total} words met`), h('div', {}, h('b', {}, p.due.length), 'to repeat')),
      p.fresh.length > 0 ? btn(`Learn ${p.fresh.length} new words`, go, 'main') : h('p', {}, 'You have met all the words. New ones come with the next refresh.')),
    p.due.length > 0 && btn(`Only repeat (${p.due.length})`, () => start(quiz(p.due))),
    p.fresh.length > 0 && h('h2', {}, 'Your next words'),
    p.fresh.length > 0 && h('div', { class: 'list' }, p.fresh.map(w => h('div', { class: 'item' }, h('b', { lang: 'es' }, w.w), h('span', { class: 'soft small' }, w.en)))),
    h('p'), h('p', { class: 'soft small' }, 'From the next day on, these words also turn up in Sentences, where you have to write them.'));
}

// ---------- Grammar ----------
const GROUPS = ['Verbs and tenses', 'Subjunctive', 'If sentences', 'Pronouns', 'Small words', 'Formal Spanish'];
const drillItems = list => list.map(d => ({ type: 'drill', d }));
// A mixed round from all topics of one theme: a few from each, due ones first.
export const groupRound = (state, topics) => shuffle(topics.flatMap(t => pickDrills(state, t.drills, Date.now(), Math.ceil(12 / topics.length)))).slice(0, 12);
export const startTopic = t => start([{ type: 'rule', topic: t }, ...drillItems(shuffle(pickDrills(app.state, t.drills)))]);
export function grammar() {
  const { state, topics } = app, due = dueDrills(state, topics.flatMap(t => t.drills)), nxt = nextTopic(state, topics);
  const last = state.checks.at(-1);
  const checkup = () => start(topics.map(t => ({ type: 'drill', d: shuffle(t.drills)[0] })), { check: true, noRepeat: true });
  const row = t => {
    const p = Math.round(100 * topicProgress(state, t.drills)), fill = h('i');
    fill.style.width = p + '%';
    return h('button', { type: 'button', class: 'item topic', onclick: () => startTopic(t) },
      h('span', { class: 'lvl' }, t.level), h('b', { lang: 'es' }, t.title), h('span', { class: 'soft small' }, t.sub), h('div', { class: 'bar', role: 'img', 'aria-label': `${p}% right` }, fill));
  };
  show(...pageHead('Grammar', 'Sorted by theme. Each topic has a short rule, then 8 questions with a "why". B1 topics are review.', true),
    h('section', { class: 'today' }, h('p', {}, 'Next for you'), h('p', { class: 'word', lang: 'es' }, nxt.title), h('p', {}, `${nxt.level} · ${nxt.sub}`), btn('Start', () => startTopic(nxt), 'main')),
    due.length > 0 && btn(`Repeat ${Math.min(due.length, 12)} questions that are due`, () => start(drillItems(shuffle(due.slice(0, 12)))), 'wide'),
    h('p'), btn('Check-up: one question per topic', checkup, 'wide'),
    last && h('p', { class: 'soft small' }, `Last check-up: ${last.right} of ${last.of}, on ${new Date(last.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`),
    GROUPS.map(g => topics.filter(t => t.group === g)).filter(ts => ts.length).flatMap(ts => [
      h('div', { class: 'ghead' }, h('h2', {}, ts[0].group), btn('Mix', () => start(drillItems(groupRound(state, ts))))),
      h('div', { class: 'list' }, ts.map(row))]));
}
export const showRule = t => openSheet(ruleCard(t), btn('Practise', () => { closeSheet(); startTopic(t); }, 'main'));

// ---------- Conjugation ----------
const DEFAULT = ['pres', 'pret', 'impf', 'fut', 'cond', 'subj'];
const chosen = () => (app.state.settings.tenses || DEFAULT).filter(t => TENSES[t]);
// The whole verb: one screen per chosen tense, all five persons at once.
export const startWhole = v => start(chosen().map(t => ({ type: 'whole', v, t })), { noRepeat: true });
export const startConj = tenses => start(pickConj(app.state, VERBS, tenses).map(q => ({ type: 'conj', q })));
export function conjugation() {
  const { state } = app, on = new Set((state.settings.tenses || DEFAULT).filter(t => TENSES[t]));
  const groups = [...new Set(Object.values(TENSES).map(t => t.group))];
  const toggle = (t, b) => {
    if (on.has(t)) on.delete(t); else on.add(t);
    b.setAttribute('aria-pressed', on.has(t));
    state.settings = { ...state.settings, tenses: [...on], u: Date.now() }; persist();
  };
  const chip = ([k, t]) => {
    const b = h('button', { type: 'button', class: 'chip', lang: 'es', 'aria-pressed': String(on.has(k)), onclick: () => toggle(k, b) }, t.name, h('span', {}, t.ex));
    return b;
  };
  const find = h('input', { type: 'search', placeholder: 'For example: traducir', 'aria-label': 'Find a verb', autocapitalize: 'off', spellcheck: 'false' });
  const list = h('div', { class: 'list' });
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const fill = () => {
    const k = plain(find.value), hits = VERBS.filter(v => plain(v.inf).startsWith(k) || (k.length > 2 && v.en.includes(k)));
    list.replaceChildren(...hits.map(v => h('button', { type: 'button', class: 'item', onclick: () => allForms(v) }, h('b', { lang: 'es' }, v.inf), h('span', { class: 'soft small' }, v.en))));
    if (!hits.length) list.append(h('div', { class: 'item soft' }, 'This verb is not in the list yet.'));
  };
  find.addEventListener('input', fill); fill();
  show(...pageHead('Conjugation', `${VERBS.length} verbs, mostly the irregular ones. Choose your tenses.`, true),
    groups.map(g => h('div', {}, h('h2', {}, g), h('div', { class: 'chips' }, Object.entries(TENSES).filter(([, t]) => t.group === g).map(chip)))),
    h('p'), btn('Start 10 questions', () => on.size ? startConj([...on]) : toast('Choose at least one tense.'), 'main'),
    h('h2', {}, 'Whole verb'), h('p', { class: 'soft' }, 'Write every form of one verb, tense by tense, in the tenses chosen above. Or tap a verb below.'),
    btn('Random verb', () => on.size ? startWhole(VERBS[Math.floor(Math.random() * VERBS.length)]) : toast('Choose at least one tense.'), 'wide'),
    h('h2', {}, 'Look up a verb'), find, h('p'), list);
}
function allForms(v) {
  openSheet(h('div', { class: 'row between' }, h('div', { class: 'word', lang: 'es' }, v.inf), speaker(v.inf)), h('p', { class: 'soft' }, v.en),
    btn('Write all forms', () => { closeSheet(); startWhole(v); }, 'main'), h('div', { class: 'tables' }, Object.keys(TENSES).map(t => table(v.inf, t))), btn('Close', closeSheet, 'wide'));
}
// ---------- México ----------
const quizItems = list => list.map(q => ({ type: 'quiz', q }));
export const startExam = () => start(quizItems(examQuestions(app.mexico)), { exam: true, noRepeat: true });
export function mexico() {
  const { state, mexico: qs } = app, p = planMexico(state, qs), today = [...p.due.slice(0, 10), ...p.fresh];
  const groups = [...new Set(qs.map(q => q.group))];
  const row = g => {
    const list = qs.filter(q => q.group === g), pct = Math.round(100 * groupProgress(state, list)), fill = h('i');
    fill.style.width = pct + '%';
    return h('button', { type: 'button', class: 'item topic', onclick: () => start(quizItems(shuffle(pickDrills(state, list, Date.now(), 8)))) },
      h('b', { lang: 'es' }, g), h('span', { class: 'soft small' }, `${list.length} questions`), h('div', { class: 'bar', role: 'img', 'aria-label': `${pct}% right` }, fill));
  };
  show(...pageHead('México', 'Prep for the naturalisation exam: history, government, geography, culture, food and Mexican Spanish.'),
    h('section', { class: 'today' }, h('div', { class: 'nums' }, h('div', {}, h('b', {}, p.known), `of ${p.total} questions seen`), h('div', {}, h('b', {}, p.due.length), 'to repeat')),
      today.length ? btn(`Today: ${today.length} questions`, () => start(quizItems(today)), 'main') : h('p', {}, 'Done for today. Try a practice exam, or a theme below.')),
    h('p'), btn('Practice exam: 10 questions, 8 to pass', startExam, 'wide'),
    h('h2', {}, 'Themes'), h('div', { class: 'list' }, groups.map(row)),
    h('p'), h('p', { class: 'soft small' }, 'The real exam (SRE) has 10 multiple-choice questions on history and culture, and you need 8 right. These questions were written for this app in that style, with facts as of December 2026. Check the official SRE study guide before the exam.'));
}

export const tile = (name, title, text, done, onclick) => h('button', { type: 'button', class: 'tile' + (done ? ' done' : ''), onclick },
  h('span', { class: 'ic' }, icon(name)), h('span', { class: 'tx' }, h('b', {}, title), h('span', { class: 'soft small' }, text)), h('span', { class: 'go', 'aria-label': done ? 'practised today' : null }, icon(done ? 'check' : 'next')));
