// Runs one practice round. A round is a list of cards: meet/ask (sentences), learn/swipe (vocabulary), rule/drill (grammar), conj, flip (flashcards).
import { app, h, btn, speaker, toast, show, openSheet, closeSheet, persist, autoSay, view } from './ui.js';
import { conjId, review, cardId, vocabId, swipeQuestion, streak, shuffle } from './session.js';
import { checkAnswer, checkDrill, hint } from './check.js';
import { TENSES, PERSONS, forms, answers } from './conjugate.js';
import { article, meaning, gapOf, spoken, marked } from './words.js';

let session = null;
export const active = () => Boolean(session);

export function start(queue, opts = {}) {
  if (!queue.length) return toast('Nothing to practise here right now.');
  session = { queue, at: 0, right: 0, asked: 0, pending: null, misses: [], ...opts };
  if (location.hash === '#session') step(); else location.hash = 'session';
}
export function commit() {
  const p = session?.pending;
  if (!p) return;
  session.pending = null;
  review(app.state, p.id, p.grade, Date.now(), p.ms);
  persist();
}
export function end() { commit(); session = null; removeEventListener('keydown', keys); }
export function step() {
  if (!session) return location.replace('#hoy');
  removeEventListener('keydown', keys);
  const item = session.queue[session.at];
  if (!item) return finish();
  SCREENS[item.type](item);
}
function next() { commit(); session.at++; step(); }

function frame(...els) {
  const fill = h('i');
  fill.style.width = 100 * session.at / session.queue.length + '%';
  show(h('div', { class: 'row' }, h('button', { type: 'button', class: 'x', 'aria-label': 'End round', onclick: () => history.back() }, '×'), h('div', { class: 'bar' }, fill)), ...els);
}
const focusMain = () => view.querySelector('.main')?.focus({ preventScroll: true });

// Only the first answer in a round decides when a card comes back; repeats are practice.
function score(item, id, grade, ms) {
  const s = session, again = { ...item, repeat: true };
  if (!item.repeat) {
    s.asked++;
    if (grade !== 'again') s.right++; else s.misses.push(item);
    s.pending = { id, grade, ms: Math.min(ms, 120000) };
  }
  if (grade === 'again' && !s.noRepeat) s.queue.splice(Math.min(s.at + 4, s.queue.length), 0, again);
  return function override(newGrade, text) {
    if (s.pending) s.pending.grade = newGrade;
    const i = s.queue.indexOf(again);
    if (i > -1) s.queue.splice(i, 1);
    if (grade === 'again' && !item.repeat) { s.right++; s.misses.pop(); }
    toast(text); next();
  };
}

const RESULT = {
  correct: ['good', 'good', '¡Correcto!'],
  accent: ['almost', 'hard', 'Almost: check the accent'],
  form: ['almost', 'hard', 'Right word, but it needs another form here'],
  wrong: ['bad', 'again', 'Not this time'],
  shown: ['bad', 'again', 'Here it is'],
};
const banner = (r, typed) => h('div', { class: 'result ' + RESULT[r][0], role: 'status' }, h('b', {}, RESULT[r][2]), typed && r !== 'correct' && h('span', {}, 'You wrote: ', typed));

// Text field with accent keys, "Show me" and "Check".
function typing(test, done) {
  const t0 = Date.now();
  const input = h('input', { class: 'answer', lang: 'es', 'aria-label': 'Your answer', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done' });
  const accents = h('div', { class: 'keys' }, [...'áéíóúüñ'].map(c => {
    const b = btn(c, () => { input.setRangeText(c, input.selectionStart, input.selectionEnd, 'end'); input.focus(); });
    b.addEventListener('pointerdown', e => e.preventDefault());   // keeps the keyboard open
    return b;
  }));
  const check = () => {
    const r = test(input.value);
    if (r === 'empty') return toast('Type your answer, or tap "Show me".');
    done(r, input.value.trim(), Date.now() - t0);
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
  return { input, els: [input, accents, h('div', { class: 'row' }, btn('Show me', () => done('shown', '', Date.now() - t0)), btn('Check', check, 'main'))] };
}

// ---------- Sentences ----------
function wordCard(w, label) {
  return h('section', { class: 'card' },
    h('p', { class: 'soft small' }, label),
    h('div', { class: 'row between' }, h('div', { class: 'word', lang: 'es' }, article(w) + w.w), speaker(w.w)),
    meaning(w), w.ex && marked(w), w.exEn && h('p', { class: 'soft' }, w.exEn), w.note && h('p', { class: 'note' }, w.note));
}
function meet({ w }) {
  frame(wordCard(w, w.set === 'formal' ? 'New word · formal and work' : 'New word'), btn('Got it', next, 'main'));
  autoSay(spoken(w)); focusMain();
}
function ask(item) {
  const w = item.w, g = gapOf(w);
  const t = typing(v => checkAnswer(v, g.answer, w.w), (r, typed, ms) => askResult(item, r, typed, ms));
  frame(h('section', { class: 'card' }, meaning(w),
    h('p', { class: 'sentence', lang: 'es' }, g.before, h('span', { class: 'gap' }, hint(g.answer)), g.after), t.els));
  t.input.focus({ preventScroll: true });
}
function askResult(item, r, typed, ms) {
  const w = item.w, g = gapOf(w), override = score(item, w.id, RESULT[r][1], ms);
  frame(
    h('section', { class: 'card' }, banner(r, typed),
      h('div', { class: 'row between' }, h('div', { class: 'word', lang: 'es' }, g.answer), speaker(spoken(w), 'Listen to the sentence')),
      g.answer.toLowerCase() !== w.w.toLowerCase() && h('p', { class: 'soft' }, 'from ', h('b', { lang: 'es' }, article(w) + w.w)),
      w.ex && marked(w), w.exEn && h('p', { class: 'soft' }, w.exEn), w.note && h('p', { class: 'note' }, w.note)),
    btn('Next', next, 'main'),
    h('div', { class: 'row' },
      r === 'correct' && !item.repeat && btn('Too easy', () => override('easy', 'You will see it much later.'), 'plain'),
      r === 'wrong' && btn('My answer fits too', () => override('hard', 'Counted as right.'), 'plain'),
      btn('Report a mistake', () => report(w.id, w.w), 'plain')));
  autoSay(spoken(w)); focusMain();
}

// ---------- Vocabulary ----------
function learn({ w, n, of }) {
  frame(wordCard(w, `Word ${n} of ${of}`),
    h('div', { class: 'row' }, session.at > 0 && btn('Back', () => { session.at--; step(); }), btn(n === of ? 'Start the quiz' : 'Next', next, 'main')));
  autoSay(w.w); focusMain();
}
let keys = null;
function swipe(item) {
  const w = item.w, q = swipeQuestion(w, item.pool), t0 = Date.now();
  const lang = q.toEnglish ? 'en' : 'es';
  const side = (dir, text) => h('button', { type: 'button', class: 'side ' + dir, lang, onclick: () => choose(dir) }, text);
  const L = side('left', q.left), R = side('right', q.rightText);
  const card = h('div', { class: 'swipe', lang: q.toEnglish ? 'es' : 'en' }, h('div', { class: q.toEnglish ? 'word' : 'meaning' }, q.prompt), h('p', { class: 'soft small' }, 'Swipe to the right answer, or tap it'));
  const foot = h('div', { class: 'foot' });
  let x0 = null, y0 = 0, dx = 0, done = false;
  const move = d => { card.style.transform = `translateX(${d}px) rotate(${d / 22}deg)`; L.classList.toggle('near', d < -40); R.classList.toggle('near', d > 40); };
  card.addEventListener('pointerdown', e => { if (done) return; x0 = e.clientX; y0 = e.clientY; dx = 0; card.setPointerCapture(e.pointerId); card.classList.add('drag'); });
  card.addEventListener('pointermove', e => { if (x0 == null || done) return; dx = e.clientX - x0; if (Math.abs(dx) > Math.abs(e.clientY - y0)) move(dx); });
  const drop = cancelled => { if (x0 == null || done) return; x0 = null; card.classList.remove('drag'); if (!cancelled && Math.abs(dx) > 80) choose(dx < 0 ? 'left' : 'right'); else move(0); };
  card.addEventListener('pointerup', () => drop(false));
  card.addEventListener('pointercancel', () => drop(true));
  function choose(dir) {
    if (done) return;
    done = true; removeEventListener('keydown', keys); L.classList.remove('near'); R.classList.remove('near');
    const ok = dir === q.right;
    score(item, vocabId(w), ok ? 'good' : 'again', Date.now() - t0);
    (q.right === 'left' ? L : R).classList.add('yes');
    if (!ok) (dir === 'left' ? L : R).classList.add('no');
    L.disabled = R.disabled = true;
    move(ok ? (dir === 'left' ? -60 : 60) : 0);
    autoSay(w.w);
    if (ok) {
      const at = session.at, s = session;
      setTimeout(() => { if (session === s && s.at === at) next(); }, 750);
    } else {
      foot.replaceChildren(h('div', { class: 'card' }, h('div', { class: 'result bad', role: 'status' }, h('b', {}, 'Not this time')), h('b', { lang: 'es' }, article(w) + w.w), h('p', {}, w.en), w.ex && marked(w)), btn('Next', next, 'main'));
      focusMain();
    }
  }
  keys = e => { if (e.key === 'ArrowLeft') choose('left'); if (e.key === 'ArrowRight') choose('right'); };
  addEventListener('keydown', keys);
  frame(card, h('div', { class: 'sides' }, L, R), foot);
  if (q.toEnglish) autoSay(w.w);
}

// ---------- Grammar ----------
export const ruleCard = t => h('section', { class: 'card' }, h('p', { class: 'soft small' }, `${t.level} · ${t.sub}`), h('div', { class: 'word', lang: 'es' }, t.title), h('ul', { class: 'rules' }, t.rule.map(r => h('li', {}, r))));
function rule({ topic }) { frame(ruleCard(topic), btn('Start', next, 'main')); focusMain(); }
const topicOf = d => app.topics.find(t => t.id === d.id.split(':')[1]);
function drill(item) {
  const d = item.d, t0 = Date.now();
  const line = h('p', { class: 'sentence', lang: 'es' }, d.before, h('span', { class: 'gap' }, '_____'), d.after);
  if (d.choices) {
    const pick = c => drillResult(item, d.answers.includes(c) ? 'correct' : 'wrong', c, Date.now() - t0);
    return frame(h('section', { class: 'card' }, line, h('div', { class: 'choices' }, d.choices.map(c => h('button', { type: 'button', lang: 'es', onclick: () => pick(c) }, c)))));
  }
  const t = typing(v => checkDrill(v, d), (r, typed, ms) => drillResult(item, r, typed, ms));
  frame(h('section', { class: 'card' }, line, h('p', { class: 'ask' }, d.prompt), t.els));
  t.input.focus({ preventScroll: true });
}
function drillResult(item, r, typed, ms) {
  const d = item.d, t = topicOf(d), text = d.before + d.answers[0] + d.after;
  score(item, d.id, RESULT[r][1], ms);
  frame(
    h('section', { class: 'card' }, banner(r, typed),
      h('div', { class: 'row between' }, h('p', { class: 'sentence', lang: 'es' }, d.before, h('mark', {}, d.answers[0]), d.after), speaker(text, 'Listen to the sentence')),
      d.answers.length > 1 && h('p', { class: 'soft' }, 'Also right: ', h('b', { lang: 'es' }, d.answers.slice(1).join(', '))),
      h('p', { class: 'soft' }, d.en),
      h('p', { class: 'note' }, h('b', {}, 'Why: '), d.why)),
    btn('Next', next, 'main'),
    h('div', { class: 'row' }, btn('Show the rule', () => openSheet(ruleCard(t), btn('Close', closeSheet, 'main')), 'plain'), btn('Report a mistake', () => report(d.id, text), 'plain')));
  autoSay(text); focusMain();
}

// ---------- Conjugation ----------
export function table(inf, t, p = -1) {
  return h('table', {}, h('caption', {}, TENSES[t].name), h('tbody', {}, forms(inf, t).map((f, i) => h('tr', { class: i === p ? 'hit' : '' }, h('th', { scope: 'row', lang: 'es' }, PERSONS[i]), h('td', { lang: 'es' }, f)))));
}
function conj(item) {
  const { q } = item, T = TENSES[q.t];
  const t = typing(v => checkAnswer(v.replace(/^\s*que\s+/i, ''), answers(q.inf, q.t, q.p)), (r, typed, ms) => conjResult(item, r, typed, ms));
  frame(h('section', { class: 'card' },
    h('div', { class: 'word', lang: 'es' }, q.inf), h('p', { class: 'soft' }, q.en),
    h('p', { class: 'ask' }, h('span', { class: 'tag', lang: 'es' }, T.name), ' ', h('span', { class: 'tag gold', lang: 'es' }, PERSONS[q.p])),
    h('p', { class: 'soft small' }, `${T.en}, like `, h('i', { lang: 'es' }, T.ex)), t.els));
  t.input.focus({ preventScroll: true });
}
function conjResult(item, r, typed, ms) {
  const { q } = item, a = answers(q.inf, q.t, q.p);
  score(item, q.id, RESULT[r][1], ms);
  frame(
    h('section', { class: 'card' }, banner(r, typed),
      h('div', { class: 'row between' }, h('div', { class: 'word', lang: 'es' }, a[0]), speaker(a[0])),
      a[1] && h('p', { class: 'soft' }, 'Also right: ', h('b', { lang: 'es' }, a[1])),
      table(q.inf, q.t, q.p)),
    btn('Next', next, 'main'));
  autoSay(a[0]); focusMain();
}

// ---------- Whole verb ----------
function whole(item) {
  const { v, t } = item, T = TENSES[t], t0 = Date.now();
  let last = null;
  const inputs = PERSONS.map((p, i) => {
    const input = h('input', { lang: 'es', 'aria-label': p, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: i < 4 ? 'next' : 'done' });
    input.addEventListener('focus', () => { last = input; });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); i < 4 ? inputs[i + 1].focus() : check(false); } });
    return input;
  });
  const rows = inputs.map((input, i) => h('label', {}, PERSONS[i], input));
  const accents = h('div', { class: 'keys' }, [...'áéíóúüñ'].map(c => {
    const b = btn(c, () => { const x = last || inputs[0]; x.setRangeText(c, x.selectionStart, x.selectionEnd, 'end'); x.focus(); });
    b.addEventListener('pointerdown', e => e.preventDefault());
    return b;
  }));
  const buttons = h('div', { class: 'row' }, btn('Show me', () => check(true)), btn('Check', () => check(false), 'main'));
  function check(shown) {
    if (!shown && inputs.every(x => !x.value.trim())) return toast('Fill in the forms, or tap "Show me".');
    const s = session, ms = Math.min(Date.now() - t0, 120000) / 5;
    let good = 0;
    inputs.forEach((input, p) => {
      const a = answers(v.inf, t, p), r = shown ? 'shown' : checkAnswer(input.value, a);
      const grade = r === 'correct' ? 'good' : r === 'accent' ? 'hard' : 'again';
      review(app.state, conjId(v.inf, t, p), grade, Date.now(), ms);
      s.asked++; if (grade !== 'again') s.right++; if (r === 'correct') good++;
      input.readOnly = true;
      rows[p].className = r === 'correct' ? 'ok' : r === 'accent' ? 'almost' : 'no';
      if (r !== 'correct') { if (shown) input.value = a[0]; else rows[p].append(h('span', { class: 'fix', lang: 'es' }, a.join(' / '))); }
    });
    persist();
    accents.remove();
    buttons.replaceWith(h('div', { class: 'result ' + (good === 5 ? 'good' : good >= 3 ? 'almost' : 'bad'), role: 'status' }, h('b', {}, shown ? 'Here they are' : good === 5 ? '¡Perfecto!' : `${good} of 5 right${inputs.some((x, p) => rows[p].className === 'almost') ? ', yellow ones only miss an accent' : ''}`)), btn('Next', next, 'main'));
    autoSay(answers(v.inf, t, 0)[0]); focusMain();
  }
  frame(h('section', { class: 'card' },
    h('div', { class: 'row between' }, h('div', { class: 'word', lang: 'es' }, v.inf), speaker(v.inf)), h('p', { class: 'soft' }, v.en),
    h('p', { class: 'ask' }, h('span', { class: 'tag', lang: 'es' }, T.name), ' ', h('span', { class: 'soft small' }, `${T.en}, like `, h('i', { lang: 'es' }, T.ex))),
    h('div', { class: 'whole' }, rows), accents, buttons));
  inputs[0].focus({ preventScroll: true });
}

// ---------- Flashcards ----------
// The sentence with the word as a gap, or marked. Loaded decks may have sentences without a gap.
function example(c, hide) {
  const m = c.ex?.match(/^([^]*?)\{([^{}]+)\}([^]*)$/);
  if (!c.ex || (hide && !m)) return null;
  return h('p', { class: 'sentence', lang: 'es' }, m ? [m[1], hide ? h('span', { class: 'gap' }, '_____') : h('mark', {}, m[2]), m[3]] : c.ex);
}
function flip(item) {
  const { c, deck, english } = item, t0 = Date.now(), english1st = english && Boolean(c.en || /\{/.test(c.ex || ''));
  const spanish = () => h('div', { class: 'row between' }, h('div', { class: c.w.length > 30 ? 'sentence' : 'word', lang: 'es' }, article(c) + c.w), speaker(c.w));
  const turn = () => {
    const ms = Date.now() - t0, rate = g => () => { score(item, cardId(deck, c), g, ms); next(); };
    frame(h('section', { class: 'card flip' }, spanish(), c.en && h('p', { class: 'meaning' }, c.en), example(c), c.exEn && h('p', { class: 'soft' }, c.exEn)),
      h('p', { class: 'soft small center' }, 'How well did you know it?'),
      h('div', { class: 'rate' }, [['Again', 'again', 'bad'], ['Hard', 'hard', 'almost'], ['Good', 'good', 'good main'], ['Easy', 'easy', 'blue']].map(([t, g, k]) => btn(t, rate(g), k))),
      h('div', { class: 'row' }, btn('Report a mistake', () => report(cardId(deck, c), c.w), 'plain')));
    if (english1st) autoSay(c.w);
    focusMain();
  };
  frame(h('section', { class: 'card flip' }, english1st ? [c.en && h('p', { class: 'meaning' }, c.en), example(c, true)] : [spanish(), example(c)]), btn('Show answer', turn, 'main'));
  if (!english1st) autoSay(c.w);
  focusMain();
}

// ---------- México ----------
// Four answers in a new order each time. After a tap: green for right, red for the wrong pick, and the why.
function quiz(item) {
  const { q } = item, t0 = Date.now();
  const opts = shuffle([q.a, ...q.wrong]);
  const foot = h('div', {});
  const buttons = opts.map(o => h('button', { type: 'button', lang: 'es', onclick: () => pick(o) }, o));
  function pick(o) {
    if (buttons[0].disabled) return;
    const ok = o === q.a;
    score(item, q.id, ok ? 'good' : 'again', Date.now() - t0);
    buttons.forEach((b, i) => { b.disabled = true; if (opts[i] === q.a) b.classList.add('yes'); else if (opts[i] === o) b.classList.add('no'); });
    foot.replaceChildren(
      h('div', { class: 'card' }, h('div', { class: 'result ' + (ok ? 'good' : 'bad'), role: 'status' }, h('b', {}, ok ? '¡Correcto!' : 'Not this time')),
        !ok && h('p', {}, 'Right: ', h('b', { lang: 'es' }, q.a)), h('p', { class: 'note' }, q.why)),
      btn('Next', next, 'main'),
      h('div', { class: 'row' }, btn('Report a mistake', () => report(q.id, q.q), 'plain')));
    focusMain();
  }
  frame(h('section', { class: 'card' }, h('p', { class: 'soft small' }, session.exam ? `Question ${session.at + 1} of ${session.queue.length}` : q.group),
    h('p', { class: 'sentence', lang: 'es' }, q.q), h('div', { class: 'choices quiz' }, buttons)), foot);
}

// ---------- End and report ----------
function finish() {
  const { right, asked, misses, check, exam } = session, s = streak(app.state), passed = right >= Math.ceil(asked * 0.8);
  session = null;
  if (check) { app.state.checks.push({ t: Date.now(), right, of: asked }); persist(); }
  app.sync();   // a copy of the round goes to the private storage
  const weak = check ? [...new Set(misses.map(m => topicOf(m.d)))] : [];
  show(
    h('h1', { lang: 'es' }, '¡Listo!'),
    h('section', { class: 'today' }, h('div', { class: 'nums' }, h('div', {}, h('b', {}, `${right} of ${asked}`), 'right at the first try'), h('div', {}, h('b', {}, s.now), s.now === 1 ? 'day in a row' : 'days in a row'))),
    exam && h('div', { class: 'result ' + (passed ? 'good' : 'bad'), role: 'status' }, h('b', {}, passed ? 'Passed. The real exam needs 8 of 10.' : `Not passed yet: the real exam needs 8 of 10.`)),
    exam && misses.length > 0 && h('p', {}, 'You missed:'),
    exam && misses.length > 0 && h('div', { class: 'list' }, misses.map(m => h('div', { class: 'item' }, h('b', { lang: 'es' }, m.q.a), h('span', { class: 'soft small', lang: 'es' }, m.q.q)))),
    check && h('p', {}, weak.length ? 'Practise these first:' : 'No weak topic found. Great.'),
    weak.length > 0 && h('div', { class: 'list' }, weak.map(t => h('div', { class: 'item' }, h('b', { lang: 'es' }, t.title), h('span', { class: 'soft small' }, `${t.level} · ${t.sub}`)))),
    !check && !exam && misses.length > 0 && h('p', { class: 'soft' }, 'The ones you missed come back tomorrow or soon after.'),
    h('p'), btn('Done', () => history.back(), 'main'));
}
function report(id, text) {
  const t = h('textarea', { rows: 3, 'aria-label': 'What is wrong', placeholder: 'For example: nobody says this in Mexico' });
  openSheet(h('h1', {}, 'What is wrong?'), h('p', { class: 'soft', lang: 'es' }, text), t, h('p'),
    btn('Save report', () => {
      app.state.reports.push({ t: Date.now(), id, note: t.value.trim() });
      persist(); closeSheet(); toast('Report saved.');
    }, 'main'));
}

const SCREENS = { meet, ask, learn, swipe, rule, drill, conj, flip, whole, quiz };
