import { load, save, mergeState, parseBackup, KEY } from './store.js';
import { review, plan, buildQueue, stats, myWords, ready, isLearned, dayStart } from './session.js';
import { checkAnswer, splitGap, makeGap, hint } from './check.js';
import { say, hush, voiceName } from './speech.js';
import { loadDictionary, search } from './dictionary.js';

const $ = s => document.querySelector(s);
const view = $('#view'), sheet = $('#sheet');
let state = load(), words = [], session = null;

const persist = () => {
  try { save(state); } catch { toast('Saving failed: the storage is full. Save a copy under "Me" now.'); }
};
const slug = w => 'w:' + w.toLowerCase().normalize('NFC').trim().replace(/\s+/g, '-');

// ---------- Building blocks ----------
// Text is always inserted as plain text, never as HTML.
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value' || k === 'checked') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter(k => k != null && k !== false));
  return el;
}
const btn = (text, onclick, cls = '') => h('button', { type: 'button', class: cls, onclick }, text);
function speaker(text, label = 'Listen') {
  const b = btn('', () => say(text), 'say');
  b.setAttribute('aria-label', label);
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/></svg>';
  return b;
}
let toastTimer;
function toast(text) {
  const e = $('#toast');
  // An open sheet covers the page, so the message has to sit inside it.
  (sheet.open ? sheet : document.body).append(e);
  e.textContent = text; e.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('on'), 3200);
}
const show = (...els) => { view.replaceChildren(...els.filter(Boolean)); window.scrollTo(0, 0); };
function closeSheet() { document.body.append($('#toast')); if (sheet.open) sheet.close(); }
function openSheet(...els) {
  closeSheet();
  sheet.replaceChildren(...els.flat().filter(Boolean));
  sheet.showModal(); sheet.scrollTop = 0;
}
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
sheet.addEventListener('close', () => document.body.append($('#toast')));

// ---------- Word helpers ----------
const PLURAL = new Set(['celos', 'ingresos', 'alrededores', 'ganas']);
const article = w => w.pos === 'm' ? (PLURAL.has(w.w) ? 'los ' : 'el ') : w.pos === 'f' ? (PLURAL.has(w.w) ? 'las ' : 'la ') : '';
const meaning = w => [h('div', { class: 'meaning' }, w.en || w.de), w.en && w.de ? h('div', { class: 'soft small' }, w.de) : null];
const gapOf = w => (w.ex && splitGap(w.ex)) || { before: '', answer: w.w, after: '' };
const spoken = w => { const g = gapOf(w); return g.before + g.answer + g.after; };
function marked(w) {
  const g = gapOf(w);
  return h('p', { class: 'sentence', lang: 'es' }, g.before, h('mark', {}, g.answer), g.after);
}

// ---------- Hoy ----------
function hoy() {
  const p = plan(state, words), s = stats(state, words), today = dayStart(Date.now());
  const n = p.reviews.length + p.fresh.length;
  const monday = new Date(today);
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  const week = [...'LMMJVSD'].map((letter, i) => {
    const d = new Date(monday); d.setDate(d.getDate() + i);
    return h('div', { class: (s.days[+d] ? 'on' : '') + (+d === today ? ' now' : '') }, h('i'), letter);
  });
  const set = n
    ? h('section', { class: 'today' },
      h('div', { class: 'nums' },
        h('div', {}, h('b', {}, p.reviews.length), 'to review'),
        h('div', {}, h('b', {}, p.fresh.length), p.fresh.length === 1 ? 'new word' : 'new words')),
      btn('Empezar', () => start(0), 'main'))
    : h('section', { class: 'card' },
      h('p', {}, s.today ? `You answered ${s.today} ${s.today === 1 ? 'card' : 'cards'} today. The rest comes back when it's time.` : 'No cards are due right now.'),
      btn('Learn 8 more new words', () => start(8), 'main'));
  show(
    h('p', { class: 'soft', lang: 'es' }, new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })),
    h('h1', { lang: 'es' }, n ? 'Hoy' : s.today ? 'Listo por hoy' : 'Nada pendiente'),
    set,
    p.waiting > 0 && h('p', { class: 'soft small' }, `${p.waiting} more reviews come after this set. New words are paused or reduced until then.`),
    h('section', { class: 'card', 'aria-label': 'Days practised this week' }, h('div', { class: 'week' }, week)),
    btn('Add a word', () => wordForm({})));
}

// ---------- Session ----------
function start(extra) {
  const queue = buildQueue(plan(state, words, Date.now(), extra));
  if (!queue.length) return toast('No more words for now.');
  session = { queue, at: 0, right: 0, asked: 0, pending: null };
  location.hash = 'session';
}
function commit() {
  const p = session?.pending;
  if (!p) return;
  session.pending = null;
  review(state, p.id, p.grade, Date.now(), p.ms);
  persist();
}
function next() { commit(); session.at++; step(); }
function frame(...els) {
  const fill = h('i');
  fill.style.width = 100 * session.at / session.queue.length + '%';
  const x = btn('×', () => history.back(), 'x');
  x.setAttribute('aria-label', 'End session');
  show(h('div', { class: 'row' }, x, h('div', { class: 'bar' }, fill)), ...els);
}
function step() {
  if (!session) return location.replace('#hoy');
  const item = session.queue[session.at];
  if (!item) return finish();
  if (item.type === 'meet') meet(item.w); else ask(item);
}
function meet(w) {
  frame(
    h('section', { class: 'card' },
      h('p', { class: 'soft small' }, w.set === 'formal' ? 'New word · formal and work' : 'New word'),
      h('div', { class: 'row between' }, h('div', { class: 'word', lang: 'es' }, article(w) + w.w), speaker(w.w)),
      meaning(w), w.ex && marked(w), w.exEn && h('p', { class: 'soft' }, w.exEn), w.note && h('p', { class: 'note' }, w.note)),
    btn('Got it', next, 'main'));
  if (state.settings.auto !== false) say(spoken(w));
  view.querySelector('.main').focus({ preventScroll: true });
}
function ask(item) {
  const w = item.w, g = gapOf(w), t0 = Date.now();
  const input = h('input', { class: 'answer', lang: 'es', 'aria-label': 'Your answer', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done' });
  const keys = h('div', { class: 'keys' }, [...'áéíóúüñ'].map(c => {
    const b = btn(c, () => { input.setRangeText(c, input.selectionStart, input.selectionEnd, 'end'); input.focus(); });
    b.addEventListener('pointerdown', e => e.preventDefault());   // keeps the keyboard open
    return b;
  }));
  const check = () => {
    const r = checkAnswer(input.value, g.answer, w.w);
    if (r === 'empty') return toast('Type the missing word, or tap "Show me".');
    result(item, r, input.value.trim(), Date.now() - t0);
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
  frame(h('section', { class: 'card' },
    meaning(w),
    h('p', { class: 'sentence', lang: 'es' }, g.before, h('span', { class: 'gap' }, hint(g.answer)), g.after),
    input, keys,
    h('div', { class: 'row' }, btn('Show me', () => result(item, 'shown', '', Date.now() - t0)), btn('Check', check, 'main'))));
  input.focus({ preventScroll: true });
}

const RESULT = {
  correct: ['good', 'good', '¡Correcto!'],
  accent: ['almost', 'hard', 'Almost: check the accent'],
  form: ['almost', 'hard', 'Right word, but it needs another form here'],
  wrong: ['bad', 'again', 'Not this time'],
  shown: ['bad', 'again', 'Here it is'],
};
function result(item, r, typed, ms) {
  const w = item.w, g = gapOf(w), [cls, grade, title] = RESULT[r], s = session;
  // Only the first answer in a session decides when the word comes back; repeats are practice.
  if (!item.repeat) {
    s.asked++;
    if (grade !== 'again') s.right++;
    s.pending = { id: w.id, grade, ms: Math.min(ms, 120000) };
  }
  const again = { type: 'ask', w, repeat: true };
  if (grade === 'again') s.queue.splice(Math.min(s.at + 4, s.queue.length), 0, again);
  const override = (newGrade, text) => {
    if (s.pending) s.pending.grade = newGrade;
    const i = s.queue.indexOf(again);
    if (i > -1) s.queue.splice(i, 1);
    if (grade === 'again' && !item.repeat) s.right++;
    toast(text); next();
  };
  frame(
    h('section', { class: 'card' },
      h('div', { class: 'result ' + cls, role: 'status' }, h('b', {}, title), typed && r !== 'correct' && h('span', {}, 'You wrote: ', typed)),
      h('div', { class: 'row between' }, h('div', { class: 'word', lang: 'es' }, g.answer), speaker(spoken(w), 'Listen to the sentence')),
      g.answer.toLowerCase() !== w.w.toLowerCase() && h('p', { class: 'soft' }, 'from ', h('b', { lang: 'es' }, article(w) + w.w)),
      w.ex && marked(w), w.exEn && h('p', { class: 'soft' }, w.exEn), w.note && h('p', { class: 'note' }, w.note)),
    btn('Next', next, 'main'),
    h('div', { class: 'row' },
      r === 'correct' && !item.repeat && btn('Too easy', () => override('easy', 'You will see it much later.'), 'plain'),
      r === 'wrong' && btn('My answer fits too', () => override('hard', 'Counted as right.'), 'plain'),
      btn('Report a mistake', () => report(w), 'plain')));
  if (state.settings.auto !== false) say(spoken(w));
  view.querySelector('.main').focus({ preventScroll: true });
}
function finish() {
  const { right, asked } = session;
  session = null;
  show(
    h('h1', { lang: 'es' }, '¡Listo!'),
    h('section', { class: 'card' }, h('p', { class: 'word' }, `${right} of ${asked}`), h('p', { class: 'soft' }, 'right at the first try. The others come back soon.')),
    btn('Done', () => history.back(), 'main'));
}
function report(w) {
  const t = h('textarea', { rows: 3, 'aria-label': 'What is wrong', placeholder: 'For example: nobody says this in Mexico' });
  openSheet(h('h1', {}, 'What is wrong?'), h('p', { class: 'soft', lang: 'es' }, w.w), t, h('p'),
    btn('Save report', () => {
      state.reports.push({ t: Date.now(), id: w.id, note: t.value.trim() });
      persist(); closeSheet(); toast('Report saved.');
    }, 'main'));
}

// ---------- Words ----------
function wordsTab() {
  const out = h('div');
  const box = h('input', { type: 'search', placeholder: 'Spanish or English word', 'aria-label': 'Search the dictionary', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false' });
  const status = w => {
    const c = state.cards[w.id];
    return (w.en || w.de || 'Needs a meaning before you can practise it') + (c ? (isLearned(c) ? ' · learned' : ' · learning') : '');
  };
  const list = () => {
    const mine = myWords(state).sort((a, b) => b.u - a.u);
    out.replaceChildren(h('h2', {}, `My words (${mine.length})`), mine.length
      ? h('div', { class: 'list' }, mine.map(w => h('button', { type: 'button', class: 'item', onclick: () => wordForm(w) },
        h('b', { lang: 'es' }, w.w), h('span', { class: 'soft small' }, status(w)))))
      : h('p', { class: 'soft' }, 'Look up a word you heard or read, then tap it to add it. Your own words come first in the daily set.'));
  };
  const find = () => {
    const q = box.value.trim();
    if (!q) return list();
    const hits = search(q);
    out.replaceChildren(h('p'),
      h('div', { class: 'list' }, hits.map(e => h('button', { type: 'button', class: 'item', onclick: () => fromDictionary(e) },
        h('b', { lang: 'es' }, e.w), h('span', { class: 'soft small' }, e.senses.map(x => x[1]).join(' · '))))),
      h('p'), btn(`Add “${q}” myself`, () => wordForm({ w: q })));
  };
  let timer;
  box.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(find, 120); });
  show(h('h1', {}, 'Words'), h('p'), box, out);
  list();
  loadDictionary()
    .then(() => { if (box.isConnected && box.value) find(); })
    .catch(() => { if (box.isConnected) toast('The dictionary needs internet once to load.'); });
}
const POS_NAME = { m: 'masculine noun', f: 'feminine noun', v: 'verb', adj: 'adjective', adv: 'adverb', n: 'noun' };
function fromDictionary(e) {
  const id = slug(e.w), built = words.find(w => w.id === id), have = state.my[id] && !state.my[id].del;
  const gap = e.ex && makeGap(e.ex[0], e.ex[3]);
  const [pos, sense] = e.senses[0];
  let action;
  if (have) action = h('p', { class: 'note' }, 'Already in your words.');
  else if (built) action = btn('Learn this next', () => {
    state.my[id] = { ...built, added: Date.now(), u: Date.now() };
    persist(); closeSheet(); toast('Moved to the front of the line.'); route();
  }, 'main');
  else action = btn('Add to my words', () => wordForm({ w: e.w, pos, en: sense.split(' · ').slice(0, 2).map(x => x.replace(/^\([^)]*\) /, '')).join('; '), ex: gap || '', exEn: gap ? e.ex[1] : '', src: 'dictionary' }), 'main');
  openSheet(
    h('div', { class: 'row between' }, h('div', { class: 'word', lang: 'es' }, e.w), speaker(e.w)),
    e.senses.map(([p, t]) => h('div', {}, h('p', { class: 'soft small' }, POS_NAME[p] || p), t.split(' · ').map(x => h('p', {}, x)))),
    e.ex && h('section', { class: 'card' }, h('p', { class: 'sentence', lang: 'es' }, e.ex[0]), h('p', { class: 'soft' }, e.ex[1]),
      h('a', { class: 'small', href: 'https://tatoeba.org/sentences/show/' + e.ex[2], target: '_blank', rel: 'noopener' }, 'Source: Tatoeba')),
    action);
}
function wordForm(w) {
  const old = w.id && state.my[w.id];
  const field = (label, el) => h('label', {}, label, el);
  const word = h('input', { value: w.w || '', lang: 'es', autocapitalize: 'off', spellcheck: 'false', readonly: Boolean(old) });
  const en = h('input', { value: w.en || '' }), de = h('input', { value: w.de || '', lang: 'de' });
  const ex = h('textarea', { rows: 2, lang: 'es', value: (w.ex || '').replace(/[{}]/g, '') });
  const exEn = h('input', { value: w.exEn || '' }), note = h('textarea', { rows: 2, value: w.note || '' });
  const form = h('input', { value: (w.ex && splitGap(w.ex)?.answer) || '', lang: 'es', autocapitalize: 'off' });
  const formField = field('How the word is written in that sentence', form);
  formField.hidden = true;
  const saveWord = () => {
    const text = word.value.trim(), id = slug(text), prev = state.my[id];
    if (!text) return toast('Type the word first.');
    if (!old && prev && !prev.del) return toast('This word is already in your list.');
    const sentence = ex.value.trim().replace(/[{}]/g, '');
    const gap = sentence && ((form.value.trim() && makeGap(sentence, form.value.trim())) || makeGap(sentence, text));
    if (sentence && !gap) { formField.hidden = false; form.focus(); return toast('How is the word written in that sentence?'); }
    const { del, ...base } = prev || {};
    state.my[id] = { ...base, id, w: text, pos: w.pos || base.pos || 'expr', en: en.value.trim(), de: de.value.trim(), ex: gap || '', exEn: exEn.value.trim(), note: note.value.trim(), src: w.src || base.src || 'me', added: base.added || Date.now(), u: Date.now() };
    persist(); closeSheet();
    toast(!ready(state.my[id]) ? 'Saved. Add a meaning to practise it.' : old ? 'Saved.' : 'Saved. It comes up with your next new words.');
    route();
  };
  const remove = () => {
    if (!confirm(`Remove “${old.w}” from your words?`)) return;
    state.my[old.id] = { id: old.id, w: old.w, del: true, u: Date.now() };
    persist(); closeSheet(); toast('Removed.'); route();
  };
  openSheet(h('h1', {}, old ? 'Edit word' : 'Add a word'),
    field('Spanish word or phrase', word), field('Meaning in English', en), field('Meaning in German (optional)', de),
    field('Sentence with the word (optional)', ex), formField, field('Translation of the sentence (optional)', exEn), field('Note (optional)', note),
    h('p'), btn('Save', saveWord, 'main'), old && h('p'), old && btn('Remove from my words', remove, 'danger'));
}

// ---------- Me ----------
function me() {
  const s = stats(state, words), today = dayStart(Date.now());
  const days = Array.from({ length: 28 }, (_, i) => { const d = new Date(today); d.setDate(d.getDate() - 27 + i); return s.days[+d] || 0; });
  const max = Math.max(10, ...days);
  const set = (k, v) => { state.settings = { ...state.settings, [k]: v, u: Date.now() }; persist(); };
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
  file.addEventListener('change', async () => {
    try { state = mergeState(state, parseBackup(await file.files[0].text())); persist(); me(); toast('Copy loaded. Nothing on this phone was lost.'); }
    catch (e) { toast(e.message); }
  });
  const exportCopy = () => {
    set('exported', Date.now());
    const url = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' }));
    const a = h('a', { href: url, download: `palabra-backup-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    me(); toast('Saved to your downloads.');
  };
  const tile = (n, label) => h('div', {}, h('b', {}, n), h('span', { class: 'soft small' }, label));
  const perDay = h('select', { onchange: e => set('newPerDay', +e.target.value) }, [0, 4, 8, 12, 15, 20].map(n => h('option', { value: n }, n)));
  perDay.value = state.settings.newPerDay;
  const last = state.settings.exported, voice = voiceName();
  show(h('h1', {}, 'Me'), h('p'),
    h('div', { class: 'stats' }, tile(s.learned, 'learned'), tile(s.started - s.learned, 'in progress'), tile(s.rate == null ? '–' : s.rate + '%', 'right, 30 days')),
    h('p', { class: 'soft small' }, 'Learned means you would still know it in about three weeks.'),
    h('section', { class: 'card' }, h('p', { class: 'soft small' }, 'Cards answered, last 4 weeks'),
      h('div', { class: 'chart', role: 'img', 'aria-label': `${days.reduce((a, b) => a + b, 0)} cards in the last 4 weeks` },
        days.map(n => { const bar = h('i', { class: n ? '' : 'none' }); bar.style.height = 100 * n / max + '%'; return bar; }))),
    h('h2', {}, 'Backup'),
    h('p', { class: 'soft' }, last ? `Last copy: ${new Date(last).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.` : 'Your progress is only on this phone. Save a copy now and then.'),
    h('div', { class: 'row' }, btn('Save a copy', exportCopy), btn('Load a copy', () => file.click())), file,
    h('h2', {}, 'Settings'),
    h('label', {}, 'New words per day', perDay),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: state.settings.auto !== false, onchange: e => set('auto', e.target.checked) }), 'Read sentences aloud automatically'),
    h('p'), btn('Test the voice', () => say('¡Hola! ¿Qué tal suena la voz?')),
    h('p', { class: 'soft small' }, voice ? `Voice: ${voice}` : 'No Spanish voice found on this device yet.'),
    state.reports.length > 0 && h('p', { class: 'soft small' }, `Reported cards: ${state.reports.length}`),
    h('h2', {}, 'Credits'),
    h('p', { class: 'soft small' }, 'Dictionary from Wiktionary (CC BY-SA), word frequencies from FrequencyWords (CC BY-SA), example sentences from Tatoeba (CC BY 2.0 FR), prepared by ',
      h('a', { href: 'https://github.com/doozan/spanish_data', target: '_blank', rel: 'noopener' }, 'spanish_data'), ' and shortened here. The trimmed dictionary is shared under CC BY-SA. Review timing by ts-fsrs (MIT).'));
}

// ---------- Navigation ----------
const ROUTES = { hoy, words: wordsTab, me, session: step };
function route() {
  const name = ROUTES[location.hash.slice(1)] ? location.hash.slice(1) : 'hoy';
  if (name !== 'session') { commit(); session = null; hush(); }
  closeSheet();
  document.body.classList.toggle('insession', name === 'session');
  for (const a of document.querySelectorAll('nav a')) {
    if (a.hash === '#' + name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  ROUTES[name]();
}
window.addEventListener('hashchange', route);
window.addEventListener('storage', e => {   // the app is open twice: keep both sides' progress
  if (e.key === KEY && e.newValue) { try { state = mergeState(state, parseBackup(e.newValue)); } catch { /* ignore */ } }
});
let openedOn = dayStart(Date.now());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return commit();
  const today = dayStart(Date.now());
  if (!session && !sheet.open && today !== openedOn) { openedOn = today; route(); }
});

navigator.storage?.persist?.();
navigator.serviceWorker?.register('sw.js').catch(() => {});
try {
  const r = await fetch('content/words.json');
  if (!r.ok) throw new Error('missing');
  words = await r.json();
  route();
} catch {
  show(h('h1', {}, 'Could not start'), h('p', {}, 'The word list did not load. Check your internet connection and try again.'), btn('Try again', () => location.reload(), 'main'));
}
