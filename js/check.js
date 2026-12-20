// Compares a typed answer with the expected one.
const tidy = s => s.normalize('NFC').toLowerCase().replace(/[¡!¿?.,;:"“”«»()]/g, ' ').replace(/[’`´]/g, "'").replace(/\s+/g, ' ').trim();
export const noAccents = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// One grammar answer. In "mánda{melas}" the whole word mándamelas is fine too.
export function checkDrill(typed, drill) {
  const stem = drill.before.match(/[\p{L}]+$/u)?.[0] ?? '';
  return checkAnswer(typed, stem ? [...drill.answers, ...drill.answers.map(a => stem + a)] : drill.answers);
}

// Returns 'correct' | 'accent' | 'form' | 'wrong' | 'empty'
export function checkAnswer(typed, answers, lemma = '') {
  const t = tidy(typed);
  if (!t) return 'empty';
  const list = [].concat(answers).map(tidy);
  if (list.includes(t)) return 'correct';
  if (list.some(a => noAccents(a) === noAccents(t))) return 'accent';
  if (lemma && noAccents(tidy(lemma)) === noAccents(t)) return 'form';
  return 'wrong';
}

// "Por fin {logré} abrir." -> { before, answer, after }
export function splitGap(ex) {
  const m = ex.match(/^(.*?)\{([^{}]+)\}(.*)$/s);
  return m && { before: m[1], answer: m[2], after: m[3] };
}

// Puts {gap} marks around a word form inside a sentence; null if it isn't there as a whole word.
export function makeGap(sentence, form) {
  const esc = form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = sentence.match(new RegExp(`(^|[^\\p{L}])(${esc})(?![\\p{L}])`, 'iu'));
  if (!m || /[{}]/.test(sentence)) return null;
  const at = m.index + m[1].length;
  return sentence.slice(0, at) + '{' + m[2] + '}' + sentence.slice(at + m[2].length);
}

// "me di cuenta" -> "m_ d_ c_____"
export const hint = answer => answer.split(' ').map(w => [...w].map((c, i) => i ? '_' : c).join('')).join(' ');
