// The right article: el plazo, la meta, los ingresos; and el ancla, because la before a stressed a becomes el.
const PLURAL = new Set(['celos', 'ingresos', 'alrededores', 'ganas', 'altibajos']);
const EL = /^(agua|águila|ala|alba|alma|alza|ancla|ansia|arca|área|arma|arpa|asma|aula|ave|habla|hacha|hada|hambre)$/;
export const article = w => w.pos === 'm' ? (PLURAL.has(w.w) ? 'los ' : 'el ') : w.pos === 'f' ? EL.test(w.w) ? 'el ' : (PLURAL.has(w.w) ? 'las ' : 'la ') : '';
