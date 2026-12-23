// Shared building blocks for all screens, plus the app's data.
import { say } from './speech.js';
import { save } from './store.js';

export const app = { state: null, words: [], topics: [], decks: [], mexico: [], sync: () => {}, refresh: () => {} };
export const $ = s => document.querySelector(s);
export const view = $('#view'), sheet = $('#sheet');

export function persist() {
  try { save(app.state); } catch { toast('Saving failed: the storage is full. Save a copy under "Me" now.'); }
}

// Text is always inserted as plain text, never as HTML.
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value' || k === 'checked') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(2).filter(k => k != null && k !== false));
  return el;
}
export const btn = (text, onclick, cls = '') => h('button', { type: 'button', class: cls, onclick }, text);

// Icons are fixed drawings from this file only.
const ICONS = {
  sound: 'M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11',
  sentences: 'M4 5h16v11H10l-4 4v-4H4zM8 9h8M8 12h5',
  vocab: 'M8 3.5h11.5V17H8zM8 7H4.5v13.5H16V17',
  cards: 'M4 8h12v12H4zM8 8V4h12v12h-4M7.500 14h5',
  flag: 'M5 21V4M5 4h13l-2.5 4L18 12H5',
  grammar: 'M5 4h11l3 3v13H5zM8.5 10h7M8.5 13.500h7M8.500 17h4',
  conj: 'M4 12a8 8 0 0 1 14-5.300L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.300L4 15M4 20v-5h5',
  mic: 'M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3',
  next: 'M9 5l7 7-7 7', check: 'M5 12.500l4.500 4.500L19 7.500', back: 'M15 5l-7 7 7 7',
};
export function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICONS[name]); s.append(p);
  return s;
}
export function speaker(text, label = 'Listen') {
  return h('button', { type: 'button', class: 'say', 'aria-label': label, onclick: () => say(text) }, icon('sound'));
}

let toastTimer;
export function toast(text) {
  const e = $('#toast');
  (sheet.open ? sheet : document.body).append(e);   // an open sheet covers the page, so the message sits inside it
  e.textContent = text; e.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('on'), 3200);
}
export const show = (...els) => { view.replaceChildren(...els.flat().filter(Boolean)); window.scrollTo(0, 0); };
export const pageHead = (title, sub, tab = false) => [
  h('div', { class: 'row head' }, !tab && h('button', { type: 'button', class: 'x', 'aria-label': 'Back', onclick: () => history.length > 1 ? history.back() : (location.hash = 'hoy') }, icon('back')), h('h1', {}, title)),
  sub && h('p', { class: 'soft' }, sub)];

export function closeSheet() { document.body.append($('#toast')); if (sheet.open) sheet.close(); }
export function openSheet(...els) {
  closeSheet();
  sheet.replaceChildren(...els.flat().filter(Boolean));
  sheet.showModal(); sheet.scrollTop = 0;
}
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
sheet.addEventListener('close', () => document.body.append($('#toast')));
export const autoSay = text => { if (app.state.settings.auto === true) say(text); };
