// Versteht deutsche Mahlzeitenbeschreibungen ohne Internet: „zwei Spiegeleier, zwei Scheiben Vollkornbrot mit etwas Butter“.
const NUM = { ein:1, eine:1, einen:1, einem:1, einer:1, eins:1, zwei:2, drei:3, vier:4, fünf:5, sechs:6, sieben:7, acht:8, neun:9, zehn:10, zwölf:12, halbe:.5, halber:.5, halben:.5, halbes:.5, anderthalb:1.5, paar:2 };
const UNIT = { g:1, gramm:1, kg:1000, kilo:1000, ml:1, milliliter:1, l:1000, liter:1000, cl:10 };
const PORT = { scheibe:'Scheibe', scheiben:'Scheibe', stück:'Stück', stücke:'Stück', glas:'Glas', gläser:'Glas', tasse:'Tasse', tassen:'Tasse', becher:'Becher', flasche:'Flasche', flaschen:'Flasche', dose:'Dose', dosen:'Dose', el:'EL', esslöffel:'EL', tl:'TL', teelöffel:'TL', portion:'Portion', portionen:'Portion', teller:'Teller', handvoll:'Handvoll', riegel:'Riegel', tafel:'Tafel', kugel:'Kugel', kugeln:'Kugel', schuss:'Schuss', tüte:'Tüte', hälfte:'Hälfte' };
const FALLBACK = { Scheibe:30, Stück:100, Glas:200, Tasse:150, Becher:150, Flasche:500, Dose:330, EL:12, TL:5, Portion:150, Teller:300, Handvoll:25, Riegel:40, Tafel:100, Kugel:60, Schuss:30, Tüte:100, Hälfte:75 };
const STOP = new Set('ich habe hab heute morgen früh mittag abend nachmittag vormittag gestern um uhr gegessen getrunken gehabt gab es dann danach noch dazu auch und mit einen der die das den dem zum zur im am in als so circa ca etwa ungefähr rund frühstück mittagessen abendessen snack kleine kleiner kleines kleinen große großer großes großen etwas bisschen wenig viel frische frischer frischem'.split(' '));
export const norm = s => s.toLowerCase().replace(/ß/g, 'ss').replace(/[^a-zäöü0-9%, .-]/g, ' ').replace(/\s+/g, ' ').trim();
const stem = w => w.replace(/(en|er|es|e|n|s)$/, '');
export function findFood(text, foods) {
  const q = norm(text); if (!q) return null; let best = null, bs = 0; const qw = q.split(' ').filter(w => !STOP.has(w)), qj = qw.join(' ');
  for (const f of foods) for (const al of [f.name, ...(f.aliases || [])]) {
    const a = norm(al); if (!a) continue; let s = 0;
    if (a === q || a === qj) s = 100; else if ((' '+qj+' ').includes(' '+a+' ')) s = 70 + a.length; else if (qw.some(w => stem(w) === stem(a) && w.length > 2)) s = 65 + a.length;
    else if (qw.some(w => a.length >= 4 && w.length > a.length && w.endsWith(a))) s = 40 + a.length; else if (qj.length >= 4 && a.startsWith(qj)) s = 35;
    if (s && !f.id.startsWith('b_')) s += 5; if (s > bs) { bs = s; best = f; }
  }
  return best;
}
export function parseTime(text, now = new Date()) {
  const t = text.toLowerCase(), d = new Date(now); let set = false, m;
  if (/vorgestern/.test(t)) d.setDate(d.getDate()-2); else if (/gestern/.test(t)) d.setDate(d.getDate()-1);
  if ((m = t.match(/(?:um |gegen )?(\d{1,2})[:.](\d{2})(?: ?uhr)?/)) && +m[1] < 24 && +m[2] < 60) { d.setHours(+m[1], +m[2], 0, 0); set = true; }
  else if ((m = t.match(/(?:um |gegen )?(\d{1,2}) ?uhr(?: (\d{1,2}))?/)) && +m[1] < 24) { d.setHours(+m[1], +(m[2]||0), 0, 0); set = true; }
  else for (const [r, h] of [[/früh(?:s|m)|heute morgen|gestern morgen|heute früh/, 8], [/mittag(?!s?schlaf)/, 12.5], [/nachmittag/, 15.5], [/abend/, 19]]) if (r.test(t)) { if (/nachmittag/.test(t) && h === 12.5) continue; d.setHours(Math.floor(h), h%1*60, 0, 0); set = true; break; }
  if (set && /abends/.test(t) && d.getHours() < 12 && d.getHours() > 3) d.setHours(d.getHours()+12);
  return { ts: +d, set };
}
export function parseMeal(text, foods, now) {
  const time = parseTime(text, now), list = [...foods], out = [], unknown = [], asks = [];
  const t = text.toLowerCase().replace(/(?:um |gegen )?\d{1,2}[:.]\d{2} ?(?:uhr)?|(?:um |gegen )?\d{1,2} uhr/g, ' ').replace(/(\d),(\d)/g, '$1.$2').replace(/(\d)(g|kg|ml|l|cl|el|tl)\b/g, '$1 $2').replace(/½/g, '0.5');
  let prev = null;
  for (const [i, raw] of t.split(/,|;|\n|\+|\bund\b|\bdazu\b|\bsowie\b|(?=\bmit\b)|\.(?!\d)/).entries()) {
    const w = raw.replace(/[^a-zäöüß0-9%. -]/g, ' ').trim().split(/\s+/).filter(Boolean); if (!w.length) continue;
    let qty = null, unit = null, port = null, small = false, size = 1; const rest = [], isWith = w[0] === 'mit';
    for (const x of w) {
      if (qty == null && /^\d+(\.\d+)?$/.test(x)) qty = +x; else if (qty == null && x in NUM) qty = NUM[x]; else if (qty != null && x in NUM && NUM[x] === .5) qty = qty === 1 ? .5 : qty+.5;
      else if (!unit && x in UNIT && qty != null) unit = x; else if (!port && x in PORT) port = PORT[x];
      else { if (/^(etwas|bisschen|wenig)$/.test(x)) small = true; if (/^klein/.test(x)) size = .75; if (/^gro(ß|ss)/.test(x)) size = 1.3; rest.push(x); }
    }
    const words = rest.filter(x => !STOP.has(x)); if (!words.length) continue;
    const f = findFood(words.join(' '), list); if (!f) { if (words.some(x => x.length > 3 && !/^(war|hatte|später|kurz|beim|büro|kantine|hause)$/.test(x))) unknown.push(words.join(' ')); continue; }
    const P = l => f.portions?.find(p => p.l === l); let g, est = true, label;
    if (unit) { g = qty*UNIT[unit]; est = false; label = `${qty} ${unit}`; }
    else if (port) { g = (qty ?? 1)*(P(port)?.g ?? FALLBACK[port]); label = `${qty ?? 1} × ${port}`; }
    else { const d = isWith && prev?.liquid && /milch|drink/i.test(f.name) ? { l:'Schuss', g:50 } : f.portions?.[0] || { l:'Portion', g:100 }; g = (qty ?? 1)*d.g; label = `${qty ?? 1} × ${d.l}`; }
    if (small && !port && !unit && !isWith) g *= .6; g *= size;
    if (/spiegelei|rührei|gebraten|bratkartoffel/.test(raw) && !/öl|in butter|ohne fett/.test(t)) asks.push({ q: `Wurde für „${words.join(' ')}“ Fett zum Braten verwendet?`, foodId: 'b_olivenoel', g: 10 });
    if (/salat/.test(raw) && f.id === 'b_salat' && !/dressing|öl/.test(t)) asks.push({ q: 'War Dressing am Salat?', foodId: 'b_dressing', g: 30 });
    out.push({ food: f, g: Math.round(g), est, label }); prev = f;
  }
  return { items: out, unknown, asks, ts: time.ts, timeSet: time.set };
}
