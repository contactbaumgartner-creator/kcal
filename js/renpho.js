// Liest den CSV-Export der Renpho-App. Reine Logik ohne Browser-Abhängigkeiten.
const LB = .45359237;
/** Werte, die nur Renpho liefert oder anders rechnet als KCAL. unit = gespeicherte Einheit. */
const COLS = [['sub', /subcut|unterhaut/, '%', 1, 75], ['visc', /visce|visz/, '', 0, 60], ['ffm', /fat[- ]?free|fettfrei/, 'kg', 15, 200], ['fatKg', /fat mass|fettmasse/, 'kg', .5, 200], ['fatP', /body ?fat|körperfett/, '%', 2, 75], ['waterP', /water|wasser/, '%', 20, 80], ['smm', /skelet/, 'kg', 5, 120], ['muscle', /muscle|muskel/, 'kg', 10, 150], ['bone', /bone|knochen/, 'kg', .5, 10], ['prot', /protein|eiwei/, '%', 3, 40], ['rest', /bmr|basal|grundumsatz/, 'kcal', 500, 5000], ['metAge', /(metabolic|body) age|(stoffwechsel|körper)alter/, 'Jahre', 5, 120]];
export const LABEL = { sub:'Unterhautfett', visc:'Viszeralfett', ffm:'Fettfreie Masse', fatKg:'Fettmasse', fatP:'Körperfett', waterP:'Körperwasser', smm:'Skelettmuskulatur', muscle:'Muskelmasse', bone:'Knochenmasse', prot:'Protein', rest:'Grundumsatz', metAge:'Stoffwechselalter' };
const MON = { jan:1, feb:2, mar:3, mär:3, mrz:3, apr:4, may:5, mai:5, jun:6, jul:7, aug:8, sep:9, oct:10, okt:10, nov:11, dec:12, dez:12 };
export function csv(txt) {
  const first = txt.slice(0, (txt.indexOf('\n')+1 || txt.length+1)-1), sep = [',', ';', '\t'].sort((a, b) => first.split(b).length-first.split(a).length)[0], R = []; let r = [], c = '', q = false;
  for (let i = 0; i < txt.length; i++) { const x = txt[i]; if (q) { if (x !== '"') c += x; else if (txt[i+1] === '"') { c += x; i++; } else q = false; } else if (x === '"') q = true; else if (x === sep) { r.push(c); c = ''; } else if (x === '\n') { r.push(c); R.push(r); r = []; c = ''; } else if (x !== '\r') c += x; }
  if (c || r.length) { r.push(c); R.push(r); } return R.map(r => r.map(x => x.replace(/[\u00a0\u202f]/g, ' ').trim())).filter(r => r.some(Boolean));
}
const num = s => { s = String(s ?? '').replace(/[^\d.,-]/g, ''); if (!/\d/.test(s)) return null; const x = +(s.includes(',') && s.includes('.') ? s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '') : s.replace(',', '.')); return Number.isFinite(x) ? x : null; };
/** → [Jahr, Monat, Tag, Stunde, Minute] oder null. mdy: Monat vor Tag bei 12/31/2025. */
export function when(d, t = '', mdy = false) {
  let m, y, mo, da; const rest = s => (t || s);
  if ((m = d.match(/^(\d{4})[.\/-](\d{1,2})[.\/-](\d{1,2})/))) [y, mo, da] = [+m[1], +m[2], +m[3]];
  else if ((m = d.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/))) [y, mo, da] = [+m[3], +m[2], +m[1]];
  else if ((m = d.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/))) [y, mo, da] = mdy ? [+m[3], +m[1], +m[2]] : [+m[3], +m[2], +m[1]];
  else if ((m = d.match(/^([a-zä]{3})[a-zä]*\.? (\d{1,2}),? (\d{4})/i))) [y, mo, da] = [+m[3], MON[m[1].toLowerCase()], +m[2]];
  else if ((m = d.match(/^(\d{1,2})\.? ([a-zä]{3})[a-zä]*\.?,? (\d{4})/i))) [y, mo, da] = [+m[3], MON[m[2].toLowerCase()], +m[1]];
  else return null;
  const z = rest(d.slice(m[0].length)).match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])?/i); let h = z ? +z[1] : 7; if (z?.[3]) h = h%12+(/p/i.test(z[3]) ? 12 : 0); const mi = z ? +z[2] : 0, x = new Date(y, mo-1, da, h, mi);
  return mo && x.getMonth() === mo-1 && x.getDate() === da && h < 24 ? x : null;
}
/** → { rows:[{ ts, kg, rp }], skipped, cols, unknown } */
export function parse(txt, now = Date.now()) {
  txt = txt.replace(/^\ufeff/, ''); if (txt.startsWith('PK')) throw new Error('Das ist eine gepackte Datei oder Excel-Datei. Bitte entpacke sie oder exportiere als CSV.');
  const R = csv(txt), hi = R.findIndex(r => r.some(c => /^(körper|body )?(weight|gewicht)\s*(\(|$)/i.test(c))); if (hi < 0) throw new Error('In der Datei gibt es keine Spalte „Weight“ oder „Gewicht“. Bitte wähle den CSV-Export aus der Renpho-App.');
  const H = R[hi].map(c => c.toLowerCase()), unit = i => H[i].match(/\(([^)]*)\)/)?.[1] || '', wi = H.findIndex(c => /^(körper|body )?(weight|gewicht)\s*(\(|$)/.test(c)), di = H.findIndex(c => /^(date|datum|messdatum)|time of meas|messzeit|zeitpunkt|measur\w* (time|date)/.test(c)), ti = H.findIndex((c, i) => i !== di && /^(time|uhrzeit|zeit)\b/.test(c));
  if (di < 0) throw new Error('In der Datei fehlt eine Spalte mit dem Datum.'); if (/^st/.test(unit(wi))) throw new Error('Die Datei enthält das Gewicht in Stone. Bitte stelle die Renpho-App auf Kilogramm und exportiere noch einmal.');
  const map = {}, used = new Set([wi, di, ti]); H.forEach((c, i) => { if (used.has(i)) return; const f = COLS.find(([k, re]) => !(k in map) && re.test(c)); if (f) { map[f[0]] = i; used.add(i); } });
  const body = R.slice(hi+1), sl = body.map(r => r[di]?.match(/^(\d{1,2})[\/-](\d{1,2})[\/-]\d{4}/)).filter(Boolean), mdy = sl.some(m => +m[2] > 12) || (!sl.some(m => +m[1] > 12) && /weight/.test(H[wi])), lb = /lb/.test(unit(wi)), rows = new Map(); let skipped = 0;
  for (const r of body) {
    const d = when(r[di] || '', ti >= 0 ? r[ti] : '', mdy); let kg = num(r[wi]); if (kg != null && lb) kg *= LB; if (!d || +d > now+36e5 || !(kg > 25 && kg < 350)) { skipped++; continue; }
    const rp = {}; for (const [k, , u, lo, hi2] of COLS) { if (!(k in map)) continue; let v = num(r[map[k]]); if (v == null) continue; const hu = unit(map[k]) || (/%/.test(r[map[k]]) ? '%' : /lb/i.test(r[map[k]]) ? 'lb' : ''); if (/lb/.test(hu)) v *= LB; if (u === 'kg' && hu === '%') v *= kg/100; else if (u === '%' && /kg|lb/.test(hu)) v *= 100/kg; if (v >= lo && v <= hi2) rp[k] = +v.toFixed(2); }
    if (rp.fatP != null) { rp.fatKg ??= +(kg*rp.fatP/100).toFixed(2); rp.ffm ??= +(kg-rp.fatKg).toFixed(2); }
    rows.set(Math.round(d/6e4), { ts:+d, kg:+kg.toFixed(2), rp });
  }
  return { rows:[...rows.values()].sort((a, b) => a.ts-b.ts), skipped, cols:Object.keys(map), unknown:H.filter((c, i) => c && !used.has(i) && !/^(no\.?|nr\.?|#|bmi.*|remarks?|bemerkung(en)?)$/.test(c)) };
}
/** Mit vorhandenen Messungen abgleichen: dieselbe Messung wird ergänzt, nicht doppelt angelegt. */
export function merge(rows, weights) {
  const fresh = [], same = [], ws = [...weights].sort((a, b) => a.ts-b.ts); let i = 0;
  for (const r of rows) { while (i < ws.length && ws[i].ts < r.ts-9e5) i++; let hit = null; for (let j = i; j < ws.length && ws[j].ts <= r.ts+9e5; j++) if (Math.abs(ws[j].kg-r.kg) <= .3 && (!hit || Math.abs(ws[j].ts-r.ts) < Math.abs(hit.ts-r.ts))) hit = ws[j];
    if (hit) same.push({ ...hit, rp:r.rp }); else fresh.push({ id:'rp_'+Math.round(r.ts/6e4), ts:r.ts, kg:r.kg, rp:r.rp, src:'Renpho-App', method:'Renpho-Import', unit:'kg', quality:'importiert' }); }
  return { fresh, same };
}
