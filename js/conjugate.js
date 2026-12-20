// Verb forms by rule plus exceptions. Every form is checked against Wiktionary data in tests/verbs.mjs.
export const PERSONS = ['yo', 'tú', 'él / ella / usted', 'nosotros', 'ellos / ustedes'];
export const TENSES = {
  pres: { name: 'Presente', en: 'present', ex: 'hablo', group: 'Present' },
  perf: { name: 'Presente perfecto', en: 'have done', ex: 'he hablado', group: 'Past' },
  pret: { name: 'Pretérito', en: 'finished past event', ex: 'hablé', group: 'Past' },
  impf: { name: 'Imperfecto', en: 'used to, was doing', ex: 'hablaba', group: 'Past' },
  plup: { name: 'Pluscuamperfecto', en: 'had done', ex: 'había hablado', group: 'Past' },
  fut: { name: 'Futuro', en: 'will do', ex: 'hablaré', group: 'Future and conditional' },
  cond: { name: 'Condicional', en: 'would do', ex: 'hablaría', group: 'Future and conditional' },
  futp: { name: 'Futuro perfecto', en: 'will have done', ex: 'habré hablado', group: 'Future and conditional' },
  subj: { name: 'Subjuntivo presente', en: 'que + present', ex: 'que hable', group: 'Subjunctive' },
  subi: { name: 'Subjuntivo imperfecto', en: 'si, quería que…', ex: 'hablara', group: 'Subjunctive' },
  subp: { name: 'Subjuntivo pluscuamperfecto', en: 'si hubiera…', ex: 'hubiera hablado', group: 'Subjunctive' },
};
export const SIMPLE = ['pres', 'pret', 'impf', 'fut', 'cond', 'subj', 'subi'];

// sc: stem change · yo: irregular yo form · pt: strong pretérito stem · ft: future stem · pp: participle · o: whole rows
const V = (inf, en, x = {}) => ({ inf, en, ...x });
export const VERBS = [
  V('ser', 'to be (identity)', { o: { pres: 'soy eres es somos son', pret: 'fui fuiste fue fuimos fueron', impf: 'era eras era éramos eran', subj: 'sea seas sea seamos sean' } }),
  V('estar', 'to be (state, place)', { pt: 'estuv', o: { pres: 'estoy estás está estamos están', subj: 'esté estés esté estemos estén' } }),
  V('tener', 'to have', { sc: 'e>ie', yo: 'tengo', pt: 'tuv', ft: 'tendr' }),
  V('hacer', 'to do, to make', { yo: 'hago', pt: 'hic', ft: 'har', pp: 'hecho' }),
  V('ir', 'to go', { o: { pres: 'voy vas va vamos van', pret: 'fui fuiste fue fuimos fueron', impf: 'iba ibas iba íbamos iban', subj: 'vaya vayas vaya vayamos vayan' } }),
  V('decir', 'to say, to tell', { sc: 'e>i', yo: 'digo', pt: 'dij', ft: 'dir', pp: 'dicho' }),
  V('poder', 'to be able to', { sc: 'o>ue', pt: 'pud', ft: 'podr' }),
  V('poner', 'to put', { yo: 'pongo', pt: 'pus', ft: 'pondr', pp: 'puesto' }),
  V('querer', 'to want', { sc: 'e>ie', pt: 'quis', ft: 'querr' }),
  V('saber', 'to know', { pt: 'sup', ft: 'sabr', o: { pres: 'sé sabes sabe sabemos saben', subj: 'sepa sepas sepa sepamos sepan' } }),
  V('venir', 'to come', { sc: 'e>ie', yo: 'vengo', pt: 'vin', ft: 'vendr' }),
  V('salir', 'to go out, to leave', { yo: 'salgo', ft: 'saldr' }),
  V('traer', 'to bring', { yo: 'traigo', pt: 'traj' }),
  V('dar', 'to give', { o: { pres: 'doy das da damos dan', pret: 'di diste dio dimos dieron', subj: 'dé des dé demos den' } }),
  V('ver', 'to see', { pp: 'visto', o: { pres: 'veo ves ve vemos ven', pret: 'vi viste vio vimos vieron', impf: 'veía veías veía veíamos veían', subj: 'vea veas vea veamos vean' } }),
  V('oír', 'to hear', { o: { pres: 'oigo oyes oye oímos oyen', subj: 'oiga oigas oiga oigamos oigan' } }),
  V('caer', 'to fall', { yo: 'caigo' }),
  V('caber', 'to fit', { yo: 'quepo', pt: 'cup', ft: 'cabr' }),
  V('leer', 'to read'), V('creer', 'to believe'),
  V('conocer', 'to know, to meet', { yo: 'conozco' }),
  V('agradecer', 'to thank', { yo: 'agradezco' }),
  V('ofrecer', 'to offer', { yo: 'ofrezco' }),
  V('establecer', 'to establish', { yo: 'establezco' }),
  V('conducir', 'to lead, to drive', { yo: 'conduzco', pt: 'conduj' }),
  V('traducir', 'to translate', { yo: 'traduzco', pt: 'traduj' }),
  V('construir', 'to build'), V('influir', 'to influence'), V('concluir', 'to conclude'),
  V('pensar', 'to think', { sc: 'e>ie' }), V('empezar', 'to begin', { sc: 'e>ie' }), V('cerrar', 'to close', { sc: 'e>ie' }),
  V('entender', 'to understand', { sc: 'e>ie' }), V('perder', 'to lose', { sc: 'e>ie' }), V('sentir', 'to feel', { sc: 'e>ie' }),
  V('preferir', 'to prefer', { sc: 'e>ie' }), V('sugerir', 'to suggest', { sc: 'e>ie' }), V('mentir', 'to lie (not tell the truth)', { sc: 'e>ie' }),
  V('encontrar', 'to find', { sc: 'o>ue' }), V('recordar', 'to remember', { sc: 'o>ue' }), V('probar', 'to try, to taste', { sc: 'o>ue' }),
  V('almorzar', 'to have lunch', { sc: 'o>ue' }), V('volver', 'to return', { sc: 'o>ue', pp: 'vuelto' }), V('resolver', 'to solve', { sc: 'o>ue', pp: 'resuelto' }),
  V('dormir', 'to sleep', { sc: 'o>ue' }), V('morir', 'to die', { sc: 'o>ue', pp: 'muerto' }), V('jugar', 'to play', { sc: 'u>ue' }),
  V('pedir', 'to ask for', { sc: 'e>i' }), V('seguir', 'to follow, to continue', { sc: 'e>i' }), V('servir', 'to serve', { sc: 'e>i' }),
  V('repetir', 'to repeat', { sc: 'e>i' }), V('conseguir', 'to get, to manage', { sc: 'e>i' }), V('elegir', 'to choose', { sc: 'e>i' }),
  V('mantener', 'to maintain', { sc: 'e>ie', yo: 'mantengo', pt: 'mantuv', ft: 'mantendr' }),
  V('proponer', 'to propose', { yo: 'propongo', pt: 'propus', ft: 'propondr', pp: 'propuesto' }),
  V('intervenir', 'to intervene', { sc: 'e>ie', yo: 'intervengo', pt: 'intervin', ft: 'intervendr' }),
  V('satisfacer', 'to satisfy', { yo: 'satisfago', pt: 'satisfic', ft: 'satisfar', pp: 'satisfecho' }),
  V('exigir', 'to demand'), V('proteger', 'to protect'), V('convencer', 'to convince'),
  V('buscar', 'to look for'), V('llegar', 'to arrive'), V('explicar', 'to explain'), V('averiguar', 'to find out'),
  V('confiar', 'to trust', { sc: 'i>í' }), V('enviar', 'to send', { sc: 'i>í' }), V('actuar', 'to act', { sc: 'u>ú' }), V('continuar', 'to continue', { sc: 'u>ú' }),
  V('abrir', 'to open', { pp: 'abierto' }), V('escribir', 'to write', { pp: 'escrito' }), V('romper', 'to break', { pp: 'roto' }), V('cubrir', 'to cover', { pp: 'cubierto' }),
  V('hablar', 'to speak'), V('lograr', 'to achieve'), V('aprender', 'to learn'), V('vivir', 'to live'), V('cumplir', 'to fulfil'),
];
const BY = new Map(VERBS.map(v => [v.inf, v]));
export const verb = inf => BY.get(inf);

const HABER = {
  perf: 'he has ha hemos han', plup: 'había habías había habíamos habían', futp: 'habré habrás habrá habremos habrán', subp: 'hubiera hubieras hubiera hubiéramos hubieran',
};
const END = {
  pres: { a: 'o as a amos an', e: 'o es e emos en', i: 'o es e imos en' },
  subj: { a: 'e es e emos en', e: 'a as a amos an', i: 'a as a amos an' },
  pret: { a: 'é aste ó amos aron', e: 'í iste ió imos ieron', i: 'í iste ió imos ieron' },
  impf: { a: 'aba abas aba ábamos aban', e: 'ía ías ía íamos ían', i: 'ía ías ía íamos ían' },
};
const FUT = 'é ás á emos án'.split(' '), COND = 'ía ías ía íamos ían'.split(' ');
const swapLast = (s, [a, b]) => { const i = s.lastIndexOf(a); return s.slice(0, i) + b + s.slice(i + a.length); };
const isUir = inf => /[^gq]uir$/.test(inf);

// Keeps the sound of the stem: buscar → busqué, exigir → exija, seguir → siga, convencer → convenza.
function join(stem, end, cls) {
  const front = /^[eéií]/.test(end);
  if (cls === 'a' && front) stem = stem.replace(/gu$/, 'gü').replace(/g$/, 'gu').replace(/c$/, 'qu').replace(/z$/, 'c');
  if (cls !== 'a' && !front) stem = stem.replace(/gu$/, 'g§').replace(/g$/, 'j').replace(/([nr])c$/, '$1z').replace('§', '');
  return stem + end;
}

function simple(v, t) {
  if (v.o?.[t]) return v.o[t].split(' ');
  const inf = v.inf, plain = inf.replace('ír', 'ir'), cls = plain.at(-2), stem = plain.slice(0, -2), sc = v.sc?.split('>');
  const boot = i => i !== 3;
  if (t === 'fut' || t === 'cond') return (t === 'fut' ? FUT : COND).map(e => (v.ft || plain) + e);
  if (t === 'impf') return END.impf[cls].split(' ').map(e => stem + e);
  if (t === 'pres') return END.pres[cls].split(' ').map((e, i) => {
    if (i === 0 && v.yo) return v.yo;
    if (isUir(inf) && boot(i)) return stem + 'y' + e;
    return join(sc && boot(i) ? swapLast(stem, sc) : stem, e, cls);
  });
  if (t === 'subj') return END.subj[cls].split(' ').map((e, i) => {
    if (v.yo) return v.yo.slice(0, -1) + e;
    if (isUir(inf)) return stem + 'y' + e;
    let s = stem;
    if (sc) s = boot(i) ? swapLast(stem, sc) : cls === 'i' ? swapLast(stem, [sc[0], sc[0] === 'o' ? 'u' : 'i']) : stem;
    return join(s, e, cls);
  });
  if (t === 'pret') {
    if (v.pt) return ['e', 'iste', 'o', 'imos', /j$/.test(v.pt) ? 'eron' : 'ieron'].map((e, i) => (i === 2 ? v.pt.replace(/ic$/, 'iz') : v.pt) + e);
    return END.pret[cls].split(' ').map((e, i) => {
      if (cls !== 'a' && /[aeo]$/.test(stem)) return stem + ['í', 'íste', 'yó', 'ímos', 'yeron'][i];
      if (isUir(inf)) return stem + ['í', 'iste', 'yó', 'imos', 'yeron'][i];
      const s = cls === 'i' && sc && (i === 2 || i === 4) ? swapLast(stem, [sc[0], sc[0] === 'o' ? 'u' : 'i']) : stem;
      return join(s, e, cls);
    });
  }
  // subjuntivo imperfecto: from "ellos" in the pretérito
  const base = simple(v, 'pret')[4].slice(0, -3);
  const acc = { a: 'á', e: 'é' }, nos = base.slice(0, -1) + (acc[base.at(-1)] || base.at(-1));
  return ['ra', 'ras', 'ra', 'ramos', 'ran'].map((e, i) => (i === 3 ? nos : base) + e);
}
export function participle(v) {
  if (v.pp) return v.pp;
  const plain = v.inf.replace('ír', 'ir'), stem = plain.slice(0, -2);
  return plain.at(-2) === 'a' ? stem + 'ado' : stem + (/[aeo]$/.test(stem) ? 'ído' : 'ido');
}
export const forms = (inf, t) => HABER[t] ? HABER[t].split(' ').map(h => `${h} ${participle(verb(inf))}`) : simple(verb(inf), t);

// All accepted answers for one question: also the -se forms of the past subjunctive.
export function answers(inf, t, p) {
  const f = forms(inf, t)[p];
  if (t === 'subi') return [f, f.replace(/ra(s|mos|n)?$/, 'se$1')];
  if (t === 'subp') return [f, f.replace(/^hubi(é|e)ra/, 'hubi$1se')];
  return [f];
}
