import { app, $, h, btn, show, closeSheet, sheet, toast, persist } from './ui.js';
import { load, mergeState, parseBackup, KEY } from './store.js';
import { plan, stats, dayStart, streak, todayByPart, planVocab, planCards, dueDrills, nextTopic, weakSpots, planMexico } from './session.js';
import { say, hush, voiceName } from './speech.js';
import { wordsTab, wordForm } from './words.js';
import { startSentences, vocab, grammar, conjugation, showRule, startConj, tile, mexico } from './parts.js';
import { step, commit, end, active } from './play.js';
import { sound, stopSound } from './sound.js';
import { cards, loadDecks } from './cards.js';
import { sync, connect, disconnect, hasKey, lastSaved, repo } from './sync.js';
import { TENSES } from './conjugate.js';

app.state = load();

// ---------- Home ----------
function home() {
  const { state, words, topics } = app, today = dayStart(Date.now());
  const p = plan(state, words), s = stats(state, words), st = streak(state), done = todayByPart(state), v = planVocab(state, words);
  const monday = new Date(today);
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  const week = [...'LMMJVSD'].map((letter, i) => {
    const d = new Date(monday); d.setDate(d.getDate() + i);
    return h('div', { class: (s.days[+d] ? 'on' : '') + (+d === today ? ' now' : '') }, h('i'), letter);
  });
  const open = p.reviews.length + p.fresh.length, due = dueDrills(state, topics.flatMap(t => t.drills)).length;
  const mx = planMexico(state, app.mexico), mxOpen = Math.min(mx.due.length, 10) + mx.fresh.length;
  const decks = app.decks.map(d => planCards(state, d)), sum = k => decks.reduce((n, d) => n + d[k].length, 0);
  const go = where => () => { location.hash = where; };
  show(
    h('p', { class: 'soft', lang: 'es' }, new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })),
    h('section', { class: 'today streak' },
      h('div', { class: 'nums' }, h('div', {}, h('b', {}, st.now), st.now === 1 ? 'day in a row' : 'days in a row'), h('div', {}, h('b', {}, Object.values(done).reduce((a, b) => a + b, 0)), 'answers today')),
      h('div', { class: 'week', role: 'img', 'aria-label': 'Days practised this week' }, week),
      h('p', { class: 'small' }, !st.today && st.now ? 'One round today keeps it going.' : st.best > st.now ? `Your best: ${st.best} days` : '')),
    h('div', { class: 'tiles' },
      tile('sentences', 'Sentences', open ? [p.reviews.length && `${p.reviews.length} to review`, p.fresh.length && `${p.fresh.length} new`].filter(Boolean).join(' · ') : 'Done for today. Tap for 8 more', done.sentences && !open, startSentences),
      tile('vocab', 'Vocabulary', v.fresh.length ? `10 harder words, then swipe${v.due.length ? ` · ${v.due.length} to repeat` : ''}` : `${v.due.length} to repeat`, done.vocab, go('vocab')),
      tile('cards', 'Cards', [sum('due') && `${sum('due')} to repeat`, sum('fresh') && `${sum('fresh')} new`].filter(Boolean).join(' · ') || 'Done for today', done.cards, go('cards')),
      tile('grammar', 'Grammar', due ? `${due} to repeat` : `Next: ${nextTopic(state, topics).title}`, done.grammar, go('grammar')),
      tile('conj', 'Conjugation', 'Present, past, future, subjunctive', done.conj, go('conjugation')),
      tile('mic', 'My R', 'pero or perro?', done.sound, go('sound')),
      tile('flag', 'México', mxOpen ? `${mxOpen} questions for the citizenship exam` : 'Done for today. Practice exam?', done.mexico && !mxOpen, go('mexico'))),
    h('p'), btn('Add a word', () => wordForm({})));
}

// ---------- Me ----------
function me() {
  const { state, words, topics } = app, s = stats(state, words), today = dayStart(Date.now()), st = streak(state);
  const days = Array.from({ length: 28 }, (_, i) => { const d = new Date(today); d.setDate(d.getDate() - 27 + i); return s.days[+d] || 0; });
  const max = Math.max(10, ...days);
  const set = (k, v) => { state.settings = { ...state.settings, [k]: v, u: Date.now() }; persist(); };
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
  file.addEventListener('change', async () => {
    try { app.state = mergeState(app.state, parseBackup(await file.files[0].text())); persist(); me(); toast('Copy loaded. Nothing on this phone was lost.'); }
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
  const key = h('input', { type: 'password', placeholder: 'Paste the key here', 'aria-label': 'Key for your private storage', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const box = (n, label) => h('div', {}, h('b', {}, n), h('span', { class: 'soft small' }, label));
  const perDay = h('select', { onchange: e => set('newPerDay', +e.target.value) }, [0, 4, 8, 12, 15, 20].map(n => h('option', { value: n }, n)));
  perDay.value = state.settings.newPerDay;
  const last = state.settings.exported, voice = voiceName();
  const weak = weakSpots(state).slice(0, 5).map(({ key, count }) => {
    const id = key.slice(2), t = key[0] === 'g' ? topics.find(t => t.id === id) : null, T = key[0] === 'k' ? TENSES[id] : null;
    if (!t && !T) return null;
    return h('button', { type: 'button', class: 'item', onclick: () => t ? showRule(t) : startConj([id]) }, h('b', { lang: 'es' }, t ? t.title : T.name), h('span', { class: 'soft small' }, `${count} ${count === 1 ? 'mistake' : 'mistakes'} · ${t ? t.sub : 'conjugation'}`));
  }).filter(Boolean);
  show(h('h1', {}, 'Me'), h('p'),
    h('div', { class: 'stats' }, box(st.now, 'days in a row'), box(st.best, 'best streak'), box(s.rate == null ? '–' : s.rate + '%', 'right, 30 days')),
    h('div', { class: 'stats two' }, box(s.learned, 'words learned'), box(s.started - s.learned, 'words in progress')),
    h('p', { class: 'soft small' }, 'Learned means you would still know it in about three weeks.'),
    h('section', { class: 'card' }, h('p', { class: 'soft small' }, 'Answers per day, last 4 weeks'),
      h('div', { class: 'chart', role: 'img', 'aria-label': `${days.reduce((a, b) => a + b, 0)} answers in the last 4 weeks` },
        days.map(n => { const bar = h('i', { class: n ? '' : 'none' }); bar.style.height = 100 * n / max + '%'; return bar; }))),
    h('h2', {}, 'Mistake diary'),
    weak.length ? h('div', { class: 'list' }, weak) : h('p', { class: 'soft' }, 'Your most common grammar and conjugation mistakes of the last 30 days will show up here.'),
    h('h2', {}, 'Private storage'),
    hasKey() ? [
      h('p', { class: 'soft' }, 'Connected. Your progress is saved after every round, and your own decks load by themselves.', lastSaved() ? ` Last saved: ${new Date(lastSaved()).toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.` : ''),
      h('div', { class: 'row' }, btn('Save now', async () => { await sync({ loud: true }); me(); }), btn('Disconnect', () => { disconnect(); me(); toast('Disconnected. Nothing was deleted.'); }))]
    : [
      h('p', { class: 'soft' }, 'Paste the key for your private storage once. Then progress is saved there and your decks load by themselves.'),
      key, h('p'), btn('Connect', async () => {
        if (!key.value.trim()) return toast('Paste the key first.');
        if (!repo()) return toast('This only works in the installed app.');
        toast('Checking the key…');
        if (!(await connect(key.value))) return toast('That key does not work. Check that it is for spanish-data with Contents: Read and write.');
        toast('Connected. Loading your decks…'); await sync(); me(); toast('Connected. Your decks are loaded.');
      }, 'main')],
    h('h2', {}, 'Backup'),
    h('p', { class: 'soft' }, last ? `Last copy: ${new Date(last).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.` : hasKey() ? 'Your progress is also kept in your private storage. You can still save an extra copy as a file.' : 'Your progress is only on this phone. Save a copy now and then.', hasKey() ? '' : ' Anki decks you loaded yourself are not in the copy; keep their files.'),
    h('div', { class: 'row' }, btn('Save a copy', exportCopy), btn('Load a copy', () => file.click())), file,
    h('h2', {}, 'Settings'),
    h('label', {}, 'New words per day in Sentences', perDay),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: state.settings.auto === true, onchange: e => set('auto', e.target.checked) }), 'Read Spanish aloud automatically'),
    h('p'), btn('Test the voice', () => say('¡Hola! ¿Qué tal suena la voz?')),
    h('p', { class: 'soft small' }, voice ? `Voice: ${voice}` : 'No Spanish voice found on this device yet.'),
    state.reports.length > 0 && h('p', { class: 'soft small' }, `Reported cards: ${state.reports.length}`),
    h('h2', {}, 'Credits'),
    h('p', { class: 'soft small' }, 'Dictionary from Wiktionary (CC BY-SA), word frequencies from FrequencyWords (CC BY-SA), example sentences from Tatoeba (CC BY 2.0 FR), prepared by ',
      h('a', { href: 'https://github.com/doozan/spanish_data', target: '_blank', rel: 'noopener' }, 'spanish_data'), ' and shortened here. The trimmed dictionary and the flashcards are shared under CC BY-SA. Review timing by ts-fsrs (MIT). The México questions were written for this app after the study areas of the SRE naturalisation exam.'));
}

// ---------- Navigation ----------
const ROUTES = { hoy: home, words: wordsTab, me, vocab, cards, grammar, conjugation, sound, mexico, session: step };
function route() {
  const name = ROUTES[location.hash.slice(1)] ? location.hash.slice(1) : 'hoy';
  if (name !== 'session') { end(); hush(); }
  stopSound(); closeSheet();
  document.body.classList.toggle('insession', name === 'session');
  for (const a of document.querySelectorAll('nav a')) {
    if (a.hash === '#' + name || (a.hash === '#hoy' && !['words', 'me', 'grammar', 'conjugation'].includes(name))) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  ROUTES[name]();
}
app.refresh = route;
window.addEventListener('hashchange', route);
window.addEventListener('storage', e => {   // the app is open twice: keep both sides' progress
  if (e.key === KEY && e.newValue) { try { app.state = mergeState(app.state, parseBackup(e.newValue)); } catch { /* ignore */ } }
});
let openedOn = dayStart(Date.now());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return commit();
  const today = dayStart(Date.now());
  if (!active() && !sheet.open && today !== openedOn) { openedOn = today; route(); }
});

navigator.storage?.persist?.();
navigator.serviceWorker?.register('sw.js').catch(() => {});
const get = async f => { const r = await fetch(f); if (!r.ok) throw new Error('missing'); return r.json(); };
try {
  const [words, topics, deck, own, mexicoQs] = await Promise.all([get('content/words.json'), get('content/grammar.json'), get('content/deck.json'), loadDecks(), get('content/mexico.json')]);
  Object.assign(app, { words, topics, mexico: mexicoQs, decks: [{ id: 'base', name: 'Harder words, B2 to C1', cards: deck }, ...own] });
  route();
  app.sync = sync;
  sync().then(changed => { if (changed && !active() && !sheet.open && ['', '#hoy', '#cards'].includes(location.hash)) route(); });
} catch (e) {
  console.error(e);
  show(h('h1', {}, 'Could not start'), h('p', {}, 'The content did not load. Check your internet connection and try again.'), btn('Try again', () => location.reload(), 'main'));
}
