// Dictionary tab and my own words.
import { app, h, btn, speaker, toast, show, openSheet, closeSheet, persist } from './ui.js';
import { myWords, ready, isLearned } from './session.js';
import { splitGap, makeGap } from './check.js';
import { loadDictionary, search } from './dictionary.js';

const slug = w => 'w:' + w.toLowerCase().normalize('NFC').trim().replace(/\s+/g, '-');
const PLURAL = new Set(['celos', 'ingresos', 'alrededores', 'ganas', 'altibajos']);
export const article = w => w.pos === 'm' ? (PLURAL.has(w.w) ? 'los ' : 'el ') : w.pos === 'f' ? (PLURAL.has(w.w) ? 'las ' : 'la ') : '';
export const meaning = w => [h('div', { class: 'meaning' }, w.en || w.de), w.en && w.de ? h('div', { class: 'soft small' }, w.de) : null];
export const gapOf = w => (w.ex && splitGap(w.ex)) || { before: '', answer: w.w, after: '' };
export const spoken = w => { const g = gapOf(w); return g.before + g.answer + g.after; };
export function marked(w) {
  const g = gapOf(w);
  return h('p', { class: 'sentence', lang: 'es' }, g.before, h('mark', {}, g.answer), g.after);
}

export function wordsTab() {
  const { state } = app, out = h('div');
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
      : h('p', { class: 'soft' }, 'Look up a word you heard or read, then tap it to add it. Your own words come first in Sentences.'));
  };
  const find = () => {
    const q = box.value.trim();
    if (!q) return list();
    out.replaceChildren(h('p'),
      h('div', { class: 'list' }, search(q).map(e => h('button', { type: 'button', class: 'item', onclick: () => fromDictionary(e) },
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
  const { state, words } = app, id = slug(e.w), built = words.find(w => w.id === id), have = state.my[id] && !state.my[id].del;
  const gap = e.ex && makeGap(e.ex[0], e.ex[3]);
  const [pos, sense] = e.senses[0];
  let action;
  if (have) action = h('p', { class: 'note' }, 'Already in your words.');
  else if (built) action = btn('Learn this next', () => {
    state.my[id] = { ...built, added: Date.now(), u: Date.now() };
    persist(); closeSheet(); toast('Moved to the front of the line.'); app.refresh();
  }, 'main');
  else action = btn('Add to my words', () => wordForm({ w: e.w, pos, en: sense.split(' · ').slice(0, 2).map(x => x.replace(/^\([^)]*\) /, '')).join('; '), ex: gap || '', exEn: gap ? e.ex[1] : '', src: 'dictionary' }), 'main');
  openSheet(
    h('div', { class: 'row between' }, h('div', { class: 'word', lang: 'es' }, e.w), speaker(e.w)),
    e.senses.map(([p, t]) => h('div', {}, h('p', { class: 'soft small' }, POS_NAME[p] || p), t.split(' · ').map(x => h('p', {}, x)))),
    e.ex && h('section', { class: 'card' }, h('p', { class: 'sentence', lang: 'es' }, e.ex[0]), h('p', { class: 'soft' }, e.ex[1]),
      h('a', { class: 'small', href: 'https://tatoeba.org/sentences/show/' + e.ex[2], target: '_blank', rel: 'noopener' }, 'Source: Tatoeba')),
    action);
}

export function wordForm(w) {
  const { state } = app, old = w.id && state.my[w.id];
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
    app.refresh();
  };
  const remove = () => {
    if (!confirm(`Remove “${old.w}” from your words?`)) return;
    state.my[old.id] = { id: old.id, w: old.w, del: true, u: Date.now() };
    persist(); closeSheet(); toast('Removed.'); app.refresh();
  };
  openSheet(h('h1', {}, old ? 'Edit word' : 'Add a word'),
    field('Spanish word or phrase', word), field('Meaning in English', en), field('Meaning in German (optional)', de),
    field('Sentence with the word (optional)', ex), formField, field('Translation of the sentence (optional)', exEn), field('Note (optional)', note),
    h('p'), btn('Save', saveWord, 'main'), old && h('p'), old && btn('Remove from my words', remove, 'danger'));
}
