// Reads Spanish aloud with the phone's own voice, Mexican if there is one.
const synth = window.speechSynthesis;
const ORDER = ['es-mx', 'es-us', 'es-419', 'es'];
let voice = null;

function pick() {
  const all = synth?.getVoices() ?? [];
  const lang = v => v.lang.toLowerCase().replace('_', '-');
  voice = null;
  for (const o of ORDER) {
    voice = all.find(v => lang(v).startsWith(o)) ?? null;
    if (voice) break;
  }
}
if (synth) { pick(); synth.addEventListener?.('voiceschanged', pick); }

export function say(text) {
  if (!synth) return;
  if (!voice) pick();
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = voice?.lang ?? 'es-MX';
  if (voice) u.voice = voice;
  u.rate = 0.95;
  synth.speak(u);
}
export const hush = () => synth?.cancel();
export const voiceName = () => { pick(); return voice && `${voice.name} (${voice.lang})`; };
