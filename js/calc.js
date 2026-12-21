// Reine Berechnungslogik ohne Browser-Abhängigkeiten. Jede Zahl in der App stammt von hier.
import { NUTR } from './foods.js';
export const DAY = 864e5, KCAL_PER_KG = 7700;
const p2 = n => String(n).padStart(2, '0');
export const dkey = d => `${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
/** Kalendertag eines Zeitpunkts; startHour verschiebt die Tagesgrenze (Schichtarbeit). */
export const dayKey = (ts, startHour = 0) => { const d = new Date(ts); if (d.getHours() < startHour) d.setDate(d.getDate() - 1); return dkey(d); };
export const keyDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m-1, d, 12); };
export const addDays = (k, n) => { const d = keyDate(k); d.setDate(d.getDate() + n); return dkey(d); };
export const dayDiff = (a, b) => Math.round((keyDate(b) - keyDate(a)) / DAY);
export const keyRange = (a, b) => { const r = []; for (let k = a, i = 0; k <= b && i < 4000; k = addDays(k, 1), i++) r.push(k); return r; };

// ───── Statistik ─────
export const ok = a => a.filter(x => x != null && Number.isFinite(x));
export const sum = a => ok(a).reduce((s, x) => s + x, 0);
export const mean = a => { a = ok(a); return a.length ? sum(a) / a.length : null; };
export const sd = a => { a = ok(a); if (a.length < 2) return null; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x-m)**2, 0) / (a.length-1)); };
export const quantile = (a, q) => { a = ok(a).sort((x, y) => x-y); if (!a.length) return null; const i = (a.length-1)*q, l = Math.floor(i); return a[l] + (a[Math.min(l+1, a.length-1)] - a[l])*(i-l); };
export const median = a => quantile(a, .5);
export function linreg(xs, ys) {
  const n = xs.length; if (n < 3) return null;
  const mx = mean(xs), my = mean(ys); let sxx = 0, sxy = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxx += (xs[i]-mx)**2; sxy += (xs[i]-mx)*(ys[i]-my); syy += (ys[i]-my)**2; }
  if (!sxx) return null;
  const b = sxy/sxx, a = my - b*mx, sse = Math.max(0, syy - b*sxy);
  return { a, b, n, r: syy ? sxy/Math.sqrt(sxx*syy) : 0, se: Math.sqrt(sse/(n-2)/sxx) };
}
export function rng(seed = 42) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/** Gruppenvergleich: Differenz B−A, 95-%-Intervall (Welch), Effektstärke, Permutations-p. */
export function compare(A, B, reps = 2000) {
  A = ok(A); B = ok(B); const na = A.length, nb = B.length; if (na < 3 || nb < 3) return null;
  const ma = mean(A), mb = mean(B), va = sd(A)**2, vb = sd(B)**2, diff = mb - ma, se = Math.sqrt(va/na + vb/nb);
  const df = se ? (va/na + vb/nb)**2 / ((va/na)**2/(na-1) + (vb/nb)**2/(nb-1)) : 1;
  const t = 1.96 + 2.4/Math.max(1, df); // Näherung des t-Quantils
  const pooled = Math.sqrt(((na-1)*va + (nb-1)*vb)/(na+nb-2));
  const all = [...A, ...B], r = rng(7); let hit = 0;
  for (let k = 0; k < reps; k++) {
    let s = 0; for (let i = 0; i < nb; i++) { const j = i + Math.floor(r()*(all.length-i)); [all[i], all[j]] = [all[j], all[i]]; s += all[i]; }
    let rest = 0; for (let i = nb; i < all.length; i++) rest += all[i];
    if (Math.abs(s/nb - rest/na) >= Math.abs(diff) - 1e-9) hit++;
  }
  return { na, nb, ma, mb, diff, lo: diff - t*se, hi: diff + t*se, d: pooled ? diff/pooled : 0, p: (hit+1)/(reps+1) };
}
/** Benjamini-Hochberg: korrigiert dafür, dass viele Zusammenhänge gleichzeitig geprüft werden. */
export function bh(ps) {
  const idx = ps.map((p, i) => [p, i]).sort((a, b) => b[0]-a[0]), out = []; let m = 1;
  idx.forEach(([p, i], k) => { m = Math.min(m, p*ps.length/(ps.length-k)); out[i] = m; }); return out;
}
export function pearson(xs, ys) { const P = xs.map((x, i) => [x, ys[i]]).filter(p => p.every(v => v != null && Number.isFinite(v))); if (P.length < 5) return { r: null, n: P.length }; const g = linreg(P.map(p => p[0]), P.map(p => p[1])); return { r: g ? g.r : null, n: P.length }; }

// ───── Energiebedarf ─────
export const PAL = { 1:1.2, 2:1.35, 3:1.5, 4:1.65, 5:1.85 };
export const JOB = { 1:'Sehr niedrig: weitgehend inaktiv', 2:'Niedrig: überwiegend sitzend', 3:'Mittel: häufig stehend', 4:'Hoch: überwiegend gehend', 5:'Sehr hoch: körperlich schwer' };
export const age = (birth, at = new Date()) => { const b = keyDate(birth); let a = at.getFullYear() - b.getFullYear(); if (at.getMonth() < b.getMonth() || (at.getMonth() === b.getMonth() && at.getDate() < b.getDate())) a--; return a; };
export function bmr(p, w, at) {
  const a = age(p.birth, at), h = p.height, model = p.bmrModel || 'mifflin';
  if (model === 'manual' && p.manualRmr) return +p.manualRmr;
  if (model === 'katch' && p.bodyfat) return 370 + 21.6*w*(1 - p.bodyfat/100);
  const avg = (m, f) => p.sex === 'm' ? m : p.sex === 'f' ? f : (m+f)/2;
  if (model === 'harris') return avg(88.362 + 13.397*w + 4.799*h - 5.677*a, 447.593 + 9.247*w + 3.098*h - 4.33*a);
  return 10*w + 6.25*h - 5*a + avg(5, -161);
}
export const SPORTS = { gehen:['Spazieren / Gehen',3.5,105], wandern:['Wandern',5.5,105], laufen:['Laufen',9.5,160], rad:['Radfahren',7,0], kraft:['Krafttraining',4.5,0], schwimmen:['Schwimmen',6.5,0], yoga:['Yoga / Mobilität',2.7,0], hiit:['HIIT / Zirkel',8,0], ball:['Ballsport',7.5,0], tanzen:['Tanzen',5,0], rudern:['Rudern',7,0], garten:['Garten- / Hausarbeit',3.8,0], sonst:['Sonstiges',5,0] };
export const sportKcal = (type, min, w) => Math.max(0, (SPORTS[type] || SPORTS.sonst)[1] - 1) * w * min/60; // netto, ohne Ruheumsatz
export const stepKcal = (steps, w, h) => 0.5 * w * steps * h*0.00000414; // ≈0,5 kcal je kg und km, Schrittlänge 41,4 % der Größe
const RANK = s => /garmin|polar|whoop|oura|watch|fitbit/i.test(s) ? 3 : /strava|health/i.test(s) ? 2 : 1;
/** Dieselbe Aktivität aus mehreren Quellen nur einmal zählen: ≥50 % zeitliche Überlappung, andere Quelle. */
export function dedupe(acts) {
  const keep = [], dup = [];
  for (const a of [...acts].sort((x, y) => RANK(y.src||'') - RANK(x.src||'') || x.ts - y.ts)) {
    const e = a.ts + a.min*6e4;
    const twin = keep.find(k => k.src !== a.src && Math.min(e, k.ts + k.min*6e4) - Math.max(a.ts, k.ts) >= .5*Math.min(a.min, k.min)*6e4);
    twin ? dup.push({ ...a, dupOf: twin.id }) : keep.push(a);
  }
  return { keep, dup };
}
/** Tagesverbrauch. Alltagsbewegung = Maximum aus Berufsfaktor und Schritten, nie die Summe. */
export function expenditure(p, w, { steps = null, acts = [], weekday = 1, at } = {}) {
  const b = bmr(p, w, at), lvl = p.levels?.[weekday] ?? p.jobLevel ?? 2;
  const { keep } = dedupe(acts); let sport = 0, foot = 0;
  for (const a of keep) { sport += a.kcal ?? sportKcal(a.type, a.min, w); foot += (SPORTS[a.type]||SPORTS.sonst)[2]*a.min; }
  const byJob = b*(PAL[lvl]-1), bySteps = steps == null ? null : b*.2 + stepKcal(Math.max(0, steps-foot), w, p.height);
  const daily = bySteps == null ? byJob : Math.max(byJob, bySteps);
  return { bmr: b, daily, sport, total: b + daily + sport, basis: bySteps != null && bySteps > byJob ? 'Schritte' : 'Tätigkeitsprofil' };
}

// ───── Nährwertsummen (fehlend ≠ null) ─────
export function itemNutr(it, k) { const v = it.n?.[k]; return v == null ? null : v*it.g/100; }
/** Summe je Nährstoff plus Abdeckung: Anteil der Menge (nach kcal), für den ein Wert bekannt ist. */
export function totals(items) {
  const t = {}, cov = {}; const E = items.reduce((s, i) => s + (itemNutr(i, 'kcal') ?? 0), 0);
  for (const k of NUTR) {
    let v = 0, known = 0, any = false;
    for (const i of items) { const x = itemNutr(i, k); if (x != null) { v += x; any = true; known += itemNutr(i, 'kcal') ?? 0; } }
    t[k] = any ? v : null; cov[k] = E ? known/E : any ? 1 : 0;
  }
  return { ...t, cov };
}
export const mealItems = ms => ms.flatMap(m => m.items);

// ───── Gewicht ─────
/** Lokale lineare Regression mit Gauß-Gewichten: glättet, ohne dem echten Verlauf hinterherzulaufen. */
export function trendAt(ws, t, bw = 9) {
  let s0 = 0, s1 = 0, s2 = 0, y0 = 0, y1 = 0;
  for (const w of ws) { const x = (w.ts - t)/DAY; if (Math.abs(x) > bw*3.5) continue; const k = Math.exp(-.5*(x/bw)**2); s0 += k; s1 += k*x; s2 += k*x*x; y0 += k*w.kg; y1 += k*x*w.kg; }
  if (!s0) return null; const det = s0*s2 - s1*s1; return det > 1e-6*s0*s0 ? (s2*y0 - s1*y1)/det : y0/s0;
}
export function slope(ws, fromTs, toTs) {
  const x = ws.filter(w => w.ts >= fromTs && w.ts <= toTs); if (x.length < 5) return null;
  const g = linreg(x.map(w => (w.ts - fromTs)/DAY), x.map(w => w.kg)); if (!g) return null;
  return { perDay: g.b, se: g.se*1.4, n: x.length, span: (x[x.length-1].ts - x[0].ts)/DAY }; // Zuschlag: Wasserschwankungen hängen von Tag zu Tag zusammen
}
/** Einordnung der neuesten Messung gegenüber dem Trend. */
export function classifyWeight(ws) {
  if (ws.length < 6) return null;
  const last = ws[ws.length-1], prev = ws.slice(0, -1), tr = trendAt(prev, last.ts), res = prev.slice(-30).map(w => w.kg - trendAt(ws, w.ts)), s = Math.max(.2, sd(res) || .4), dev = last.kg - tr;
  return { dev, typical: s, trend: trendAt(ws, last.ts), kind: Math.abs(dev) > 2*s ? 'ungewöhnlich' : 'normal' };
}
export function plateau(ws, now) {
  for (const d of [56, 42, 28, 21, 14]) { const s = slope(ws, now - d*DAY, now); if (s && s.span >= d*.7 && Math.abs(s.perDay*7) < .12 && s.se*7 < .15) return { days: d, ...s }; } return null;
}

// ───── Körperzusammensetzung ─────
/** Schätzung aus Gewicht und Fuß-zu-Fuß-Widerstand (50 kHz). null, wenn die Formeln nicht gelten.
 *  Fettfreie Masse: Nutr J 2015;14:52 (554 Erwachsene, gegen DXA, Standardfehler 3,2 kg). Skelettmuskulatur: Janssen 2000 (J Appl Physiol 89:465), dort Hand zu Fuß gemessen, daher gröber. Wasser: 73,2 % der fettfreien Masse. */
export function bodyComp(p, kg, ohm, at) {
  if (!p?.birth || !p.height || !(kg > 25) || !(ohm >= 150 && ohm <= 1200) || p.pregnant) return null;
  const a = age(p.birth, at); if (a < 16) return null; const sex = p.sex === 'm' ? 1 : p.sex === 'f' ? 0 : .5, q = p.height**2/ohm;
  const ffm = 13.055 + .204*kg + .394*q - .136*a + 8.125*sex, fatKg = kg - ffm, fatP = fatKg/kg*100; if (!(fatP >= 3 && fatP <= 65)) return null;
  return { fatP, fatKg, ffm, smm: .401*q + 3.825*sex - .071*a + 5.102, waterP: .732*ffm/kg*100, rest: 370 + 21.6*ffm };
}

// ───── Lernender Kalorienbedarf ─────
/** intake: [{key,kcal}] vollständiger Tage; formula: mittlerer Formelwert im Fenster. */
export function adaptive({ intake, ws, formula, from, to, days }) {
  const need = { tage: Math.max(0, 10 - intake.length), wiegen: 0 };
  const s = slope(ws, from, to); if (!s || s.n < 6 || s.span < 12) need.wiegen = Math.max(1, 6 - (s?.n || ws.filter(w => w.ts >= from).length));
  const coverage = intake.length/days;
  if (need.tage || need.wiegen || coverage < .5) return { ready: false, need, coverage, formula };
  const kin = mean(intake.map(d => d.kcal)), seIn = (sd(intake.map(d => d.kcal))||0)/Math.sqrt(intake.length)*Math.sqrt(Math.max(.05, 1-coverage));
  const obs = kin - s.perDay*KCAL_PER_KG, seObs = Math.hypot(s.se*KCAL_PER_KG, seIn, .04*kin), seF = .1*formula;
  const wObs = seF**2/(seF**2 + seObs**2), tdee = wObs*obs + (1-wObs)*formula, se = Math.sqrt(1/(1/seF**2 + 1/seObs**2));
  return { ready: true, tdee, se, lo: tdee - 1.28*se, hi: tdee + 1.28*se, obs, seObs, formula, wObs, intake: kin, nIntake: intake.length, perWeek: s.perDay*7, seWeek: s.se*7, nW: s.n, coverage, days, gap: tdee/formula - 1 };
}
/** Kalorienziel mit Sicherheitsgrenzen. pace in kg/Woche (negativ = abnehmen). */
export function target(p, w, tdee, at) {
  const notes = [], bm = w/(p.height/100)**2, a = age(p.birth, at); let pace = +p.pace || 0;
  if (pace < 0 && (a < 18 || p.pregnant)) { pace = 0; notes.push(a < 18 ? 'Unter 18 Jahren berechnet die App kein Defizit. Bitte ärztlich begleiten lassen.' : 'In Schwangerschaft und Stillzeit berechnet die App kein Defizit.'); }
  if (pace < 0 && bm < 18.5) { pace = 0; notes.push('Dein BMI liegt unter 18,5. Die App plant deshalb kein Defizit.'); }
  if (pace < -.01*w) { pace = -.01*w; notes.push('Das Tempo ist auf 1 % des Körpergewichts pro Woche begrenzt.'); }
  let kcal = tdee + pace*KCAL_PER_KG/7; const floor = Math.max(p.sex === 'm' ? 1500 : p.sex === 'f' ? 1200 : 1350, .9*bmr(p, w, at));
  if (pace < 0 && kcal < floor) { kcal = floor; notes.push('Das Ziel wurde auf eine Untergrenze angehoben, damit die Versorgung ausreicht.'); }
  kcal = Math.round(kcal/10)*10;
  const ref = bm > 27 ? 25*(p.height/100)**2 : w, prot = Math.round(ref*(p.protein || 1.6));
  const keto = p.diet?.includes('keto'), low = p.diet?.includes('lowcarb');
  const f = Math.round(keto ? (kcal - prot*4 - 30*4)/9 : low ? kcal*.42/9 : Math.max(.7*ref, kcal*.3/9)), c = Math.max(0, Math.round((kcal - prot*4 - f*9)/4));
  return { kcal, p: prot, f, c, fib: Math.max(30, Math.round(kcal*.0125)), pace, notes };
}

// ───── Prognose ─────
/** Tagesweise Simulation: der Verbrauch sinkt mit dem Gewicht (≈22 kcal je kg). */
export function simulate({ w, tdee, intake, days, goal }) {
  const w0 = w, path = [w]; let hit = goal != null && Math.abs(w-goal) < .05 ? 0 : null; const dir = goal != null ? Math.sign(goal-w0) : 0;
  for (let d = 1; d <= days; d++) { w += (intake - (tdee + 22*(w-w0)))/KCAL_PER_KG; path.push(w); if (hit == null && dir && (w-goal)*dir >= 0) hit = d; }
  return { path, hit };
}
export function forecast(o, se = 150) {
  const mid = simulate(o), a = simulate({ ...o, tdee: o.tdee + 1.28*se }), b = simulate({ ...o, tdee: o.tdee - 1.28*se });
  const noise = .5; // übliche Messschwankung
  return { mid: mid.path, lo: a.path.map((v, i) => Math.min(v, b.path[i]) - noise*(i>0)), hi: a.path.map((v, i) => Math.max(v, b.path[i]) + noise*(i>0)), hit: mid.hit, hitLo: a.hit, hitHi: b.hit };
}
