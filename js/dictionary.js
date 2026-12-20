// Offline dictionary: look up Spanish words and forms, or search by English meaning.
import { noAccents } from './check.js';

let dict = null, loading = null;
const flat = s => noAccents(s.toLowerCase().trim());

export function prepare(d) {
  const forms = new Map();
  for (const [f, w] of Object.entries(d.forms)) {
    const k = flat(f);
    if (!forms.has(k)) forms.set(k, new Set());
    forms.get(k).add(w);
  }
  const words = d.words.map(([w, senses, ex], rank) => ({ w, senses, ex, rank, key: flat(w), en: senses.map(s => s[1]).join(' · ').toLowerCase() }));
  dict = { forms, words };
}

export function loadDictionary() {
  loading ??= fetch('content/dictionary.json')
    .then(r => { if (!r.ok) throw new Error('missing'); return r.json(); })
    .then(prepare)
    .catch(e => { loading = null; throw e; });
  return loading;
}

// Best matches first: the word itself, its base form, exact English meaning, words starting like this, English meaning containing it.
export function search(q, limit = 30) {
  const k = flat(q);
  if (!dict || !k) return [];
  const bases = dict.forms.get(k), hits = [];
  const en = q.toLowerCase().trim().replace(/^to /, ''), esc = en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const exact = en.length > 2 ? new RegExp(`(^|· |\\) |, |; |to |an? )${esc}(?=$| ·|,|;| \\()`) : null;
  const inside = en.length > 2 ? new RegExp(`(^|[^a-z])${esc}(?![a-z])`) : null;
  for (const e of dict.words) {
    const s = e.key === k ? 0 : bases?.has(e.w) ? 1 : exact?.test(e.en) ? 2 : k.length > 1 && e.key.startsWith(k) ? 3 : inside?.test(e.en) ? 4 : -1;
    if (s >= 0) hits.push([s, e]);
  }
  return hits.sort((a, b) => a[0] - b[0] || a[1].rank - b[1].rank).slice(0, limit).map(x => x[1]);
}
