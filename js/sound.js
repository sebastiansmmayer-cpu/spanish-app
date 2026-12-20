// Practising the Spanish R. The phone's speech recognition says which word it heard; recordings stay on the phone.
import { app, h, btn, show, pageHead, persist, toast } from './ui.js';
import { noAccents } from './check.js';
import { say, hush } from './speech.js';

export const SETS = [
  { name: 'pero or perro', pairs: true, items: ['pero', 'perro', 'caro', 'carro', 'cero', 'cerro', 'para', 'parra', 'coro', 'corro', 'moro', 'morro'] },
  { name: 'Soft r', items: ['cara', 'hora', 'mira', 'toro', 'loro', 'puro', 'pared', 'dinero', 'quiero'] },
  { name: 'Strong r at the start', items: ['rojo', 'ropa', 'río', 'rico', 'rubio', 'regalo', 'ratón', 'rápido'] },
  { name: 'Strong r after n, l, s', items: ['Enrique', 'honra', 'alrededor', 'Israel', 'sonrisa', 'enredo'] },
  { name: 'r before another sound', items: ['comer', 'parque', 'verde', 'tarde', 'puerta', 'carta', 'tres', 'trabajo'] },
  { name: 'Sentences', items: ['Pero el carro es caro', 'El perro de Rosa corre rápido', 'Rápido ruedan los carros', 'Enrique quiere ir a Monterrey', 'Erre con erre cigarro, erre con erre barril'] },
];
const TIPS = [
  ['Soft r (pero)', 'One quick flick of the tongue tip against the ridge behind your upper teeth. Almost the "dd" in American "ladder".'],
  ['Strong r (perro, rojo)', 'The tongue tip vibrates several times at the same spot. Keep the throat relaxed, so no Bavarian back R. Start with "tr" as in "tres", then hold it: trrr.'],
];
const plain = s => noAccents(s.toLowerCase()).replace(/[^a-zñ ]/g, '').replace(/\s+/g, ' ').trim();

// 'match' | 'twin' (the other word of the pair) | 'other'
export function judge(heard, target, set) {
  const h0 = plain(heard), t = plain(target);
  if (h0 === t) return 'match';
  if (set.pairs) { const i = set.items.indexOf(target), twin = set.items[i % 2 ? i - 1 : i + 1]; if (h0 === plain(twin)) return 'twin'; }
  return 'other';
}

let recorder = null, recognizer = null, clipUrl = null;
export function stopSound() {
  try { recognizer?.abort(); } catch { /* already stopped */ }
  if (recorder?.state === 'recording') recorder.stop();
  if (clipUrl) { URL.revokeObjectURL(clipUrl); clipUrl = null; }
}

let setNo = 0, at = 0;
export function sound() {
  stopSound();
  const set = SETS[setNo], word = set.items[at], out = h('div', { role: 'status' });
  const go = d => { at = (at + d + set.items.length) % set.items.length; sound(); };
  const result = (cls, title, text) => out.replaceChildren(h('div', { class: 'result ' + cls }, h('b', {}, title), text && h('span', {}, text)));
  const log = ok => { app.state.log.push([Date.now(), 'r:' + plain(word).replaceAll(' ', '-'), ok ? 3 : 1, 0]); persist(); };

  const speak = h('button', { type: 'button', class: 'main', onclick: listen }, 'Say it');
  function listen() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return result('almost', 'Not available in this browser', 'Use Chrome on your phone, or record yourself below.');
    hush(); stopSound();
    const r = recognizer = new SR();
    r.lang = 'es-MX'; r.maxAlternatives = 1; r.interimResults = false;
    let answered = false;
    speak.textContent = 'Listening…'; speak.disabled = true; out.replaceChildren();
    r.onresult = e => {
      answered = true;
      const heard = e.results[0][0].transcript, j = judge(heard, word, set);
      log(j === 'match');
      if (j === 'match') result('good', `It heard “${heard}”`, set.pairs ? 'The r came across.' : 'Well understood.');
      else if (j === 'twin') result('bad', `It heard “${heard}”`, `You were aiming for “${word}”. ${word.includes('rr') ? 'Let the tongue vibrate longer.' : 'Only one short flick.'}`);
      else result('almost', `It heard “${heard}”`, `You were aiming for “${word}”. Try once more.`);
    };
    r.onerror = e => {
      answered = true;
      const M = { 'not-allowed': ['Microphone is blocked', 'Allow the microphone for this app in the Chrome site settings.'], 'service-not-allowed': ['Microphone is blocked', 'Allow the microphone for this app in the Chrome site settings.'], network: ['No connection', 'Listening needs internet. Recording yourself works offline.'], 'no-speech': ['Nothing heard', 'Speak right after you tap the button.'] };
      if (e.error !== 'aborted') result('almost', ...(M[e.error] || ['That did not work', 'Please try again.']));
    };
    r.onend = () => { speak.textContent = 'Say it'; speak.disabled = false; if (!answered && speak.isConnected) result('almost', 'Nothing heard', 'Speak right after you tap the button.'); };
    try { r.start(); } catch { r.onend(); }
  }

  const player = h('audio', { controls: true, hidden: true });
  const rec = btn('Record myself', async () => {
    if (recorder?.state === 'recording') return recorder.stop();
    let stream;
    try { hush(); stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return toast('The microphone is blocked. Allow it in the Chrome site settings.'); }
    const parts = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = e => parts.push(e.data);
    const limit = setTimeout(() => recorder.state === 'recording' && recorder.stop(), 8000);
    recorder.onstop = () => {
      clearTimeout(limit); stream.getTracks().forEach(t => t.stop()); rec.textContent = 'Record again';
      if (!player.isConnected) return;
      if (clipUrl) URL.revokeObjectURL(clipUrl);
      clipUrl = URL.createObjectURL(new Blob(parts, { type: recorder.mimeType }));
      player.src = clipUrl; player.hidden = false; player.play().catch(() => {});
    };
    recorder.start(); rec.textContent = 'Stop';
  });

  show(...pageHead('My R', 'Listen, say it, and see what the phone heard.'),
    h('select', { 'aria-label': 'Practice set', onchange: e => { setNo = +e.target.value; at = 0; sound(); } }, SETS.map((s, i) => { const o = h('option', { value: i }, s.name); o.selected = i === setNo; return o; })),
    h('section', { class: 'card center' }, h('div', { class: set.items[0].includes(' ') ? 'meaning big' : 'word huge', lang: 'es' }, word), h('p', { class: 'soft small' }, `${at + 1} of ${set.items.length}`),
      h('div', { class: 'row' }, btn('Back', () => go(-1)), btn('Listen', () => say(word)), btn('Next', () => go(1)))),
    speak, h('p'), out, rec, h('p'), player,
    h('h2', {}, 'How to make the sound'),
    TIPS.map(([t, x]) => h('p', {}, h('b', {}, t + ': '), x)),
    h('p', { class: 'soft small' }, '"Say it" uses the speech recognition built into Chrome, so that audio goes to Google. It only tells you which word was understood. It may accept a back-of-the-throat R, so also compare your recording with "Listen". Recordings stay on your phone and are not kept.'));
}
