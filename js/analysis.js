// Auswertungen über den gesamten Datenbestand S (siehe store.js). Rein lesend.
import * as C from './calc.js';
const { DAY, mean, sum, ok, keyDate, addDays, dayKey, keyRange } = C;
export const WD = ['So','Mo','Di','Mi','Do','Fr','Sa'], WDL = ['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
export const CATS = { breakfast:'Frühstück', lunch:'Mittagessen', dinner:'Abendessen', snack:'Zwischenmahlzeit' };
export const REASONS = ['Hunger','Appetit','Gewohnheit','Gesellschaft','Stress','Langeweile','Belohnung'];
let memo = new WeakMap();
const cached = (S, k, f) => { let m = memo.get(S); if (!m || m.rev !== S.rev) { m = { rev: S.rev, v: {} }; memo.set(S, m); } return k in m.v ? m.v[k] : (m.v[k] = f()); };
const group = (a, f) => { const m = {}; for (const x of a) (m[f(x)] ||= []).push(x); return m; };
export const startH = S => S.profile?.dayStart || 0;
export const today = S => dayKey(S.now?.() ?? Date.now(), startH(S));
export const index = S => cached(S, 'index', () => { const h = startH(S), k = x => dayKey(x.ts, h);
  return { meals: group(S.meals, k), acts: group(S.activities, k), hyd: group(S.hydration, k), w: group(S.weights, k), sleep: group(S.sleep, x => dayKey(x.ts)), exp: group(S.expenses, k), days: Object.fromEntries(S.days.map(d => [d.id, d])) }; });
export const weightsSorted = S => cached(S, 'ws', () => [...S.weights].sort((a, b) => a.ts-b.ts));
export const currentWeight = S => cached(S, 'cw', () => { const ws = weightsSorted(S); return ws.length ? C.trendAt(ws, ws[ws.length-1].ts) : S.profile?.weight; });
const wAt = (S, key) => { const ws = weightsSorted(S); if (!ws.length) return S.profile.weight; const t = +keyDate(key); if (t <= ws[0].ts) return ws[0].kg; return C.trendAt(ws, Math.min(t, ws[ws.length-1].ts)) ?? currentWeight(S); };
export const dayMeals = (S, k) => (index(S).meals[k] || []).slice().sort((a, b) => a.ts-b.ts);
export const formulaDay = (S, k) => cached(S, 'f'+k, () => { const I = index(S); return C.expenditure(S.profile, wAt(S, k), { steps: I.days[k]?.steps ?? null, acts: I.acts[k] || [], weekday: keyDate(k).getDay(), at: keyDate(k) }); });
export function isComplete(S, k) {
  const I = index(S), f = I.days[k]?.complete; if (f != null) return f; if (k >= today(S)) return false;
  const ms = I.meals[k] || []; return ms.length >= 2 && C.totals(C.mealItems(ms)).kcal >= .45*formulaDay(S, k).total;
}
export const adaptive = S => cached(S, 'adaptive', () => {
  if (!S.profile) return null; const end = addDays(today(S), -1), ws = weightsSorted(S), first = S.meals.length ? dayKey(Math.min(...S.meals.map(m => m.ts)), startH(S)) : end;
  const from = [addDays(end, -41), first].sort()[1], keys = keyRange(from, end); if (keys.length < 5) return { ready: false, need: { tage: 10, wiegen: 6 }, coverage: 0, formula: formulaDay(S, today(S)).total };
  const intake = keys.filter(k => isComplete(S, k)).map(k => ({ key: k, kcal: C.totals(C.mealItems(dayMeals(S, k))).kcal }));
  return C.adaptive({ intake, ws, formula: mean(keys.map(k => formulaDay(S, k).total)), from: +keyDate(from) - DAY/2, to: +keyDate(end) + DAY/2, days: keys.length });
});
export const burn = (S, k) => { const a = adaptive(S), f = formulaDay(S, k); return f.total*(a?.ready ? a.tdee/a.formula : 1); };
export const tdeeNow = S => { const a = adaptive(S); if (a?.ready) return a.tdee; const e = addDays(today(S), -1); return mean(keyRange(addDays(e, -13), e).map(k => formulaDay(S, k).total)); };
export const goalAt = (S, k) => { const g = [...S.goals].sort((a, b) => a.from < b.from ? -1 : a.from > b.from ? 1 : a.ts-b.ts); return g.filter(x => x.from <= k).pop() || g[0] || null; };
export function goalProposal(S) {
  const a = adaptive(S), g = goalAt(S, today(S)); if (!a?.ready || !g) return null;
  const t = C.target(S.profile, currentWeight(S), a.tdee), diff = t.kcal - g.kcal; if (Math.abs(diff) < 80 || S.settings.declined?.kcal === t.kcal) return null;
  return { ...t, diff, old: g.kcal, a };
}

/** Alle Messungen mit den daraus geschätzten Körperwerten, zeitlich sortiert. */
export const COMP = ['fatP','fatKg','ffm','smm','waterP','bmi','rest','ohm'];
export const bodySeries = S => cached(S, 'body', () => weightsSorted(S).map(w => ({ ts:w.ts, key:dayKey(w.ts, startH(S)), bmi:S.profile?.height ? w.kg/(S.profile.height/100)**2 : null, ohm:w.ohm ?? null, rp:w.rp || null, ...C.bodyComp(S.profile, w.kg, w.ohm, new Date(w.ts)) })));

// ───── Tagestabelle: eine Zeile je Tag, Grundlage aller Statistiken ─────
const hr = ts => { const d = new Date(ts); return d.getHours() + d.getMinutes()/60; };
export const row = (S, k) => cached(S, 'row'+k, () => {
  const I = index(S), h0 = startH(S), ms = dayMeals(S, k), its = C.mealItems(ms), t = C.totals(its), d = I.days[k] || {}, done = isComplete(S, k), rel = ts => { const h = hr(ts); return h < h0 ? h+24 : h; };
  const ek = f => done ? sum(ms.flatMap(m => m.items.filter(i => f(i, m)).map(i => C.itemNutr(i, 'kcal')))) : null, food = ms.filter(m => (C.totals(m.items).kcal || 0) >= 50);
  const wd = keyDate(k).getDay(), sl = (I.sleep[k] || []), w = mean((I.w[k] || []).map(x => x.kg)), work = d.shift !== 'frei' && (d.shift ? true : (S.profile?.workdays || [1,2,3,4,5]).includes(wd));
  const r = { key: k, wd, done, weekend: wd === 0 || wd === 6, work, home: work && (d.home ?? (S.profile?.homeDays || []).includes(wd)), shift: d.shift || null };
  for (const n of ['kcal','p','c','sugar','f','sat','fib','salt','alc','caf','ca','fe','mg','vc','b12','fol','vd']) r[n] = done && (t.cov[n] > .6 || n === 'kcal') ? t[n] : null;
  const E = r.kcal || null;
  r.kDrink = ek(i => i.liquid); r.kAlc = done ? (t.alc ?? 0)*7 : null; r.kSnack = ek((i, m) => m.cat === 'snack'); r.kRest = ek((i, m) => m.place === 'Restaurant');
  r.kEve = ek((i, m) => rel(m.ts) >= 20); r.k1621 = ek((i, m) => rel(m.ts) >= 16 && rel(m.ts) < 21); r.rest = ms.some(m => m.place === 'Restaurant');
  r.first = done && food.length ? rel(food[0].ts) : null; r.last = done && food.length ? rel(food[food.length-1].ts) : null; r.window = r.first != null ? r.last-r.first : null; r.n = done ? food.length : null;
  const lunch = ms.find(m => m.cat === 'lunch'); r.lunch = lunch ? rel(lunch.ts) : null;
  r.fast = null; if (r.first != null) { const y = (I.meals[addDays(k, -1)] || []).filter(m => (C.totals(m.items).kcal || 0) >= 50).map(m => m.ts); if (y.length) r.fast = (food[0].ts - Math.max(...y))/36e5; }
  const bc = bodySeries(S).filter(x => x.key === k); for (const n of COMP) r[n] = mean(bc.map(x => x[n]));
  r.weight = w; r.steps = d.steps ?? null; r.sport = I.acts[k] ? sum(C.dedupe(I.acts[k]).keep.map(a => a.min)) : 0;
  r.burn = S.profile ? burn(S, k) : null; r.bal = E != null && r.burn ? E - r.burn : null;
  r.sleep = sl.length ? sum(sl.map(s => s.h)) : null; r.sleepQ = mean(sl.map(s => s.q)); r.bed = sl.length && sl[0].bed != null ? sl[0].bed : null;
  for (const m of ['stress','energy','mood','motivation','digestion','pain','rhr']) r[m] = d[m] ?? null;
  r.water = (I.hyd[k] || []).length || its.some(i => i.liquid) ? sum((I.hyd[k] || []).map(x => x.ml)) + sum(its.filter(i => i.liquid).map(i => i.g)) : null;
  r.costMeal = done ? (ok(its.map(i => i.price)).length ? sum(its.map(i => i.price == null ? null : i.price*i.g/100)) : null) : null; r.spend = I.exp[k] ? sum(I.exp[k].map(x => x.eur)) : null;
  const share = f => E ? sum(its.filter(f).map(i => C.itemNutr(i, 'kcal')))/E*100 : null; r.plant = share(i => i.diet === 'v'); r.upf = share(i => i.nova === 4); r.weighed = share(i => !i.est);
  r.variety = done ? new Set(its.map(i => i.foodId)).size : null;
  return r;
});
export const table = (S, from, to) => keyRange(from, to).map(k => row(S, k));
export const firstDay = S => cached(S, 'first', () => { const t = [...S.meals, ...S.weights, ...S.sleep].map(x => x.ts); return [t.length ? dayKey(t.reduce((a, b) => Math.min(a, b))) : today(S), ...S.days.map(d => d.id)].sort()[0]; });
const M = (l, u, d = 0, agg) => ({ l, u, d, agg });
export const METRICS = { kcal:M('Kalorienaufnahme','kcal'), burn:M('Verbrauch (geschätzt)','kcal'), bal:M('Energiebilanz','kcal'), weight:M('Gewicht','kg',1), fatP:M('Körperfett (geschätzt)','%',1), fatKg:M('Fettmasse (geschätzt)','kg',1), ffm:M('Fettfreie Masse (geschätzt)','kg',1), smm:M('Skelettmuskulatur (geschätzt)','kg',1), waterP:M('Körperwasser (geschätzt)','%',1), bmi:M('BMI','',1), rest:M('Ruheumsatz aus fettfreier Masse (geschätzt)','kcal'), ohm:M('Körperwiderstand','Ω'), p:M('Eiweiß','g'), c:M('Kohlenhydrate','g'), f:M('Fett','g'), sugar:M('Zucker','g'), fib:M('Ballaststoffe','g'), salt:M('Salz','g',1), sat:M('Gesättigte Fettsäuren','g'),
  alc:M('Alkohol','g'), caf:M('Koffein','mg'), kDrink:M('Kalorien aus Getränken','kcal'), kAlc:M('Kalorien aus Alkohol','kcal'), kSnack:M('Kalorien aus Snacks','kcal'), kRest:M('Kalorien im Restaurant','kcal'), kEve:M('Kalorien nach 20 Uhr','kcal'), first:M('Erste Mahlzeit','Uhr',1), last:M('Letzte Mahlzeit','Uhr',1), window:M('Essensfenster','h',1), fast:M('Fastendauer','h',1), n:M('Mahlzeiten','',1),
  steps:M('Schritte',''), sport:M('Training','min'), sleep:M('Schlafdauer','h',1), sleepQ:M('Schlafqualität','/10',1), water:M('Flüssigkeit','ml'), stress:M('Stress','/10',1), energy:M('Energielevel','/10',1), mood:M('Stimmung','/10',1), rhr:M('Ruhepuls','bpm'), costMeal:M('Kosten der Mahlzeiten','€',2), upf:M('Anteil stark verarbeitet','%'), plant:M('Anteil pflanzlich','%'), variety:M('Verschiedene Lebensmittel','',1), weighed:M('Anteil gewogen','%') };

export function summary(S, from, to) {
  const T = table(S, from, to), done = T.filter(r => r.done), out = { from, to, days: T.length, done: done.length, T };
  for (const k in METRICS) out[k] = mean(T.map(r => r[k]));
  out.balSum = sum(done.map(r => r.bal)); out.inGoal = done.length ? done.filter(r => { const g = goalAt(S, r.key); return g && Math.abs(r.kcal-g.kcal) <= .1*g.kcal; }).length/done.length*100 : null;
  const ws = weightsSorted(S); if (ws.length) { const a = C.trendAt(ws, Math.max(+keyDate(from), ws[0].ts)), b = C.trendAt(ws, Math.min(+keyDate(to), ws[ws.length-1].ts)); out.dW = +keyDate(to) >= ws[0].ts && a != null && b != null ? b-a : null; }
  return out;
}
/** Wochentage inkl. „wie viel des Werktagsdefizits gleicht das Wochenende aus“. */
export function weekdays(S, from, to) {
  const T = table(S, from, to).filter(r => r.done && r.bal != null), W = [1,2,3,4,5,6,0].map(d => { const x = T.filter(r => r.wd === d); return { d, l: WD[d], n: x.length, in: mean(x.map(r => r.kcal)), out: mean(x.map(r => r.burn)), bal: mean(x.map(r => r.bal)) }; });
  return { W, off: W.every(w => w.n) ? offset(W.map(w => w.bal)) : null };
}
export function offset(b) { const wk = sum(b.slice(0, 5)), we = b[5]+b[6]; return { wk, we, total: wk+we, share: wk < 0 && we > 0 ? we/-wk*100 : null }; }
export function foodRanking(S, from, to, key = 'kcal') {
  const m = {}; for (const k of keyRange(from, to)) for (const i of C.mealItems(dayMeals(S, k))) { const o = m[i.name] ||= { name: i.name, group: i.group, v: 0, g: 0, n: 0, eur: 0, p: 0, kcal: 0 }; o.v += C.itemNutr(i, key) || 0; o.kcal += C.itemNutr(i, 'kcal') || 0; o.p += C.itemNutr(i, 'p') || 0; o.g += i.g; o.n++; if (i.price != null) o.eur += i.price*i.g/100; }
  return Object.values(m).sort((a, b) => b.v-a.v);
}
/** Kalorien je Wochentag × 3-Stunden-Block, Mittel über vollständige Tage. */
export function hourMap(S, from, to) {
  const T = table(S, from, to).filter(r => r.done), cnt = Array(7).fill(0), g = [...Array(7)].map(() => Array(24).fill(0));
  for (const r of T) { cnt[r.wd]++; for (const m of dayMeals(S, r.key)) g[r.wd][new Date(m.ts).getHours()] += C.totals(m.items).kcal || 0; }
  return [1,2,3,4,5,6,0].map(d => ({ l: WD[d], n: cnt[d], h: g[d].map(v => cnt[d] ? v/cnt[d] : null) }));
}
export function satiety(S, from, to) {
  const m = {}; let all = [];
  for (const k of keyRange(from, to)) { const ms = dayMeals(S, k); ms.forEach((x, i) => { if (x.satiety == null) return; const t = C.totals(x.items); if (!t.kcal || t.kcal < 100) return; const nx = ms.slice(i+1).find(y => (C.totals(y.items).kcal || 0) >= 50), gap = nx ? (nx.ts-x.ts)/36e5 : null, r = { s: x.satiety, gap, kcal: t.kcal, p: t.p, fib: t.fib, pd: t.p == null ? null : t.p*400/t.kcal }; all.push(r);
    for (const id of new Set(x.items.filter(i => !i.liquid && (C.itemNutr(i, 'kcal') || 0) >= .15*t.kcal).map(i => i.name))) (m[id] ||= []).push(r); }); }
  const base = mean(all.map(r => r.s)), fit = all.length >= 10 ? C.linreg(all.map(r => r.kcal), all.map(r => r.s)) : null; all.forEach(r => r.x = r.s - (fit ? fit.a + fit.b*r.kcal : base)); // größere Mahlzeiten sättigen ohnehin mehr, deshalb Vergleich bei gleicher Kalorienmenge
  const foods = Object.entries(m).filter(([, r]) => r.length >= 4).map(([name, r]) => ({ name, n: r.length, s: mean(r.map(x => x.s)), gap: mean(r.map(x => x.gap)), kcal: mean(r.map(x => x.kcal)), adj: sum(r.map(x => x.x))/(r.length+4) })).sort((a, b) => b.adj-a.adj);
  const md = C.median(all.map(r => r.pd)); return { n: all.length, base, foods, protein: all.length >= 16 ? { cut: md, ...C.compare(all.filter(r => r.pd < md).map(r => r.gap), all.filter(r => r.pd >= md).map(r => r.gap)) } : null };
}

// ───── Zusammenhänge ─────
const f0 = v => Math.round(Math.abs(v)).toLocaleString('de-DE'), f1 = v => Math.abs(v).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const more = (d, a = 'mehr', b = 'weniger') => d > 0 ? a : b;
// a/b: Bedingung für Vergleichs- und Testgruppe · y: Zielgröße · lag: Tage Verzögerung
const TESTS = [
  { id:'sleepKcal', t:'Schlaf und Kalorienaufnahme', a:r => r.sleep >= 7, b:r => r.sleep != null && r.sleep < 6, an:'Nächte mit mindestens 7 h', bn:'Nächte unter 6 h', y:'kcal', s:x => `Nach Nächten mit weniger als 6 Stunden Schlaf hast du im Schnitt ${f0(x.diff)} kcal ${more(x.diff)} gegessen als nach Nächten mit mindestens 7 Stunden.`, conf:'Stress, Schichtlage, Alkohol am Vorabend', ex:'sleep' },
  { id:'sleepSteps', t:'Schlaf und Bewegung', a:r => r.sleep != null && r.sleep < 6.5, b:r => r.sleep >= 7, an:'unter 6,5 h', bn:'mindestens 7 h', y:'steps', s:x => `Nach mindestens 7 Stunden Schlaf bist du im Schnitt ${f0(x.diff)} Schritte ${more(x.diff)} gegangen als nach kurzen Nächten.`, conf:'Wochenende, Wetter, Arbeitszeiten' },
  { id:'stressSugar', t:'Stress und Zucker', a:r => r.stress != null && r.stress <= 4, b:r => r.stress >= 7, an:'Stress höchstens 4', bn:'Stress ab 7', y:'sugar', s:x => `An stressigen Tagen hast du im Schnitt ${f0(x.diff)} g ${more(x.diff)} Zucker gegessen als an ruhigen.`, conf:'Schlaf, Arbeitstage, Verfügbarkeit von Süßem' },
  { id:'alcSleep', t:'Alkohol und Schlaf', a:r => r.alc != null && r.alc < 1, b:r => r.alc >= 10, an:'Tage ohne Alkohol', bn:'Tage mit Alkohol', y:'sleepQ', lag:1, s:x => `In Nächten nach Alkohol hast du deinen Schlaf um ${f1(x.diff)} Punkte ${more(x.diff, 'besser', 'schlechter')} bewertet.`, conf:'Wochenende, spätes Zubettgehen', ex:'alcohol' },
  { id:'saltWeight', t:'Salz und Gewicht am Folgetag', q:'salt', y:'dw', lag:1, s:x => `Nach Tagen mit viel Salz lag dein Gewicht am nächsten Morgen ${f1(x.diff)} kg ${more(x.diff, 'höher', 'niedriger')} gegenüber dem Trend als nach salzarmen Tagen. Das spricht eher für Wasser als für Fett.`, conf:'Kohlenhydratmenge, späte Mahlzeiten' },
  { id:'homeSnack', t:'Homeoffice und Snacks', a:r => r.work && !r.home, b:r => r.work && r.home, an:'Tage vor Ort', bn:'Homeoffice-Tage', y:'kSnack', s:x => `Im Homeoffice hast du im Schnitt ${f0(x.diff)} kcal ${more(x.diff)} aus Snacks aufgenommen als an Tagen vor Ort.`, conf:'Feste Homeoffice-Wochentage' },
  { id:'lunchEve', t:'Spätes Mittagessen und Abendkonsum', a:r => r.lunch != null && r.lunch < 13, b:r => r.lunch >= 13.5, an:'Mittagessen vor 13:00', bn:'Mittagessen ab 13:30', y:'k1621', s:x => `Bei spätem Mittagessen hast du zwischen 16 und 21 Uhr im Schnitt ${f0(x.diff)} kcal ${more(x.diff)} gegessen.`, conf:'Wochenende, Größe des Mittagessens', ex:'dinner' },
  { id:'restKcal', t:'Restaurant und Kalorien', a:r => !r.rest, b:r => r.rest, an:'Tage ohne Restaurant', bn:'Tage mit Restaurant', y:'kcal', s:x => `An Tagen mit Restaurantbesuch hast du im Schnitt ${f0(x.diff)} kcal ${more(x.diff)} aufgenommen.`, conf:'Wochenende, Alkohol, geschätzte Portionen' },
  { id:'protEve', t:'Eiweiß und Abendkonsum', q:'p', y:'kSnack', s:x => `An eiweißreichen Tagen hast du im Schnitt ${f0(x.diff)} kcal ${more(x.diff)} aus Snacks aufgenommen als an eiweißarmen.`, conf:'Wochentag, Trainingstage', ex:'protein' },
  { id:'fibKcal', t:'Ballaststoffe und Kalorien', q:'fib', y:'kcal', s:x => `An Tagen mit vielen Ballaststoffen lag deine Aufnahme im Schnitt ${f0(x.diff)} kcal ${more(x.diff, 'höher', 'niedriger')}.`, conf:'Insgesamt größere Essensmenge' },
  { id:'cafSleep', t:'Koffein und Schlafdauer', q:'caf', y:'sleep', lag:1, s:x => `Nach Tagen mit viel Koffein hast du ${f1(x.diff)} Stunden ${more(x.diff, 'länger', 'kürzer')} geschlafen.`, conf:'Müdigkeit führt auch zu mehr Kaffee' },
  { id:'weKcal', t:'Wochenende und Kalorien', a:r => !r.weekend, b:r => r.weekend, an:'Montag bis Freitag', bn:'Samstag und Sonntag', y:'kcal', s:x => `Am Wochenende hast du im Schnitt ${f0(x.diff)} kcal ${more(x.diff)} pro Tag gegessen als unter der Woche.`, conf:'Restaurantbesuche, Alkohol, anderer Tagesrhythmus' },
];
export function insights(S, from, to) {
  return cached(S, `ins${from}${to}`, () => {
    const ws = weightsSorted(S), T = table(S, from, to).map(r => ({ ...r, dw: r.weight == null ? null : r.weight - C.trendAt(ws, +keyDate(r.key)) })), by = Object.fromEntries(T.map(r => [r.key, r])), res = [];
    for (const t of TESTS) {
      let { a, b, an, bn } = t; const unit = t.y === 'dw' ? 'kg' : METRICS[t.y]?.u ?? 'kcal';
      if (t.q) { const v = T.map(r => r[t.q]), lo = C.quantile(v, 1/3), hi = C.quantile(v, 2/3), m = METRICS[t.q], fm = x => x?.toLocaleString('de-DE', { maximumFractionDigits: m.d }); a = r => r[t.q] != null && r[t.q] <= lo; b = r => r[t.q] != null && r[t.q] >= hi; an = `Drittel mit wenig ${m.l} (bis ${fm(lo)} ${m.u})`; bn = `Drittel mit viel ${m.l} (ab ${fm(hi)} ${m.u})`; }
      const y = r => { const q = t.lag ? by[addDays(r.key, t.lag)] : r; return q ? q[t.y] : null; };
      const A = T.filter(r => a(r) && y(r) != null), B = T.filter(r => b(r) && y(r) != null), c = A.length >= 8 && B.length >= 8 ? C.compare(A.map(y), B.map(y)) : null;
      if (!c) { res.push({ id: t.id, title: t.t, an, bn, na: A.length, nb: B.length, status: 'zuwenig' }); continue; }
      let adj = null; if (t.id !== 'weKcal' && t.id !== 'homeSnack') { const D = [true, false].map(w => [A.filter(r => r.weekend === w).map(y), B.filter(r => r.weekend === w).map(y)]).filter(([p, q]) => p.length >= 3 && q.length >= 3); if (D.length) { const W = D.map(([p, q]) => p.length*q.length/(p.length+q.length)); adj = sum(D.map(([p, q], i) => (mean(q)-mean(p))*W[i]))/sum(W); } }
      let peak = null; if (t.y === 'kcal' && t.id !== 'fibKcal') { const h = R => mean(R.map(r => r.k1621)), d = h(B)-h(A); if (d > .5*c.diff && c.diff > 0) peak = 'Besonders deutlich war der Unterschied zwischen 16 und 21 Uhr.'; }
      res.push({ id: t.id, title: t.t, an, bn, unit, ...c, adj, peak, text: t.s(c), conf: t.conf, ex: t.ex, quality: mean(T.map(r => r.done ? 100 : 0)), weighed: mean(T.map(r => r.weighed)), from, to, status: 'ok', dig: unit === 'kg' || unit === 'h' || unit === '/10' ? 1 : 0 });
    }
    const L = res.filter(r => r.status === 'ok'), q = C.bh(L.map(r => r.p)); L.forEach((r, i) => { r.q = q[i]; if (r.q > .1) r.status = 'unklar'; r.strength = Math.abs(r.d) >= .8 ? 'stark' : Math.abs(r.d) >= .5 ? 'mittel' : 'schwach'; });
    return res.sort((x, y) => (y.status === 'ok') - (x.status === 'ok') || (y.status === 'unklar') - (x.status === 'unklar') || Math.abs(y.d || 0) - Math.abs(x.d || 0));
  });
}
/** Warum stagniert das Gewicht? Prüft die naheliegenden Ursachen der Reihe nach an den Daten. */
export function whyStalled(S) {
  const t = today(S), now = +keyDate(t) + DAY/2, ws = weightsSorted(S), s = C.slope(ws, now - 21*DAY, now), a = adaptive(S), A = summary(S, addDays(t, -21), addDays(t, -1)), out = [];
  if (!s) return { slope: null, reasons: [{ t: 'Zu wenige Messungen', x: 'Für eine Aussage braucht es mindestens fünf Gewichtsmessungen in drei Wochen.' }] };
  if (s.perDay*7 < -.15) return { slope: s, reasons: [{ t: 'Du nimmst ab', x: `Der Trend der letzten 21 Tage liegt bei ${f1(s.perDay*7)} kg pro Woche nach unten. Einzelne Messungen überdecken das leicht.` }] };
  if (A.done/A.days < .75) out.push({ t: 'Lücken im Tagebuch', x: `Nur ${A.done} von ${A.days} Tagen sind vollständig. Fehlende Tage sind oft die mit mehr Kalorien.` });
  if (a?.ready && a.gap < -.05) out.push({ t: 'Der Verbrauch liegt unter der Formel', x: `Aus deinen Daten ergeben sich rund ${f0(a.tdee)} kcal statt ${f0(a.formula)} kcal. Das kann ein niedrigerer Verbrauch sein oder nicht erfasste Kalorien. Beides lässt sich rechnerisch nicht trennen.` });
  const wd = weekdays(S, addDays(t, -42), addDays(t, -1)).off; if (wd?.share > 25) out.push({ t: 'Das Wochenende gleicht aus', x: `Montag bis Freitag entsteht ein Defizit von ${f0(wd.wk)} kcal. Samstag und Sonntag heben ${f0(wd.share)} % davon wieder auf.` });
  if (A.weighed != null && A.weighed < 60) out.push({ t: 'Viele geschätzte Portionen', x: `Nur ${f0(A.weighed)} % deiner Kalorien stammen aus gewogenen Mengen. Öl, Nüsse und Käse werden besonders oft unterschätzt.` });
  if (s.se*7 > .2) out.push({ t: 'Wasser kann den Trend verdecken', x: `Die Unsicherheit des Trends beträgt ±${f1(s.se*7*1.96)} kg pro Woche. Eine echte Abnahme kann darin noch verborgen sein.` });
  if (!out.length) out.push({ t: 'Aufnahme und Verbrauch sind ausgeglichen', x: `Im Schnitt nimmst du ${f0(A.kcal || 0)} kcal auf und verbrauchst etwa ${f0(tdeeNow(S))} kcal.` });
  return { slope: s, reasons: out };
}
export const EXPERIMENTS = { alcohol:['Ohne Alkohol',30,'Kein Alkohol'], soda:['Ohne zuckerhaltige Getränke',14,'Wasser, Tee oder zuckerfreie Getränke'], steps:['2.000 Schritte mehr',28,'Jeden Tag 2.000 zusätzliche Schritte'], breakfast:['Regelmäßiges Frühstück',14,'Jeden Tag vor 10 Uhr frühstücken'], dinner:['Früheres Abendessen',28,'Letzte Mahlzeit vor 19:30 Uhr'], sleep:['Feste Schlafenszeiten',14,'Jeden Abend zur gleichen Zeit ins Bett'], protein:['Mehr Eiweiß',14,'Zu jeder Hauptmahlzeit eine Eiweißquelle'] };
export const EXP_METRICS = ['kcal','sleep','rhr','energy','stress','steps','sugar','kEve','costMeal'];
export function experimentReport(S, x) {
  const end = addDays(x.start, x.days-1), last = [end, addDays(today(S), -1)].sort()[0], base = [addDays(x.start, -x.days), addDays(x.start, -1)];
  const A = table(S, ...base), B = last >= x.start ? table(S, x.start, last) : [], rows = EXP_METRICS.map(k => { const a = ok(A.map(r => r[k])), b = ok(B.map(r => r[k])); return { k, a: mean(a), b: mean(b), na: a.length, nb: b.length, c: a.length >= 5 && b.length >= 5 ? C.compare(a, b, 1000) : null }; }).filter(r => r.na || r.nb);
  const notes = [], sh = T => T.length ? T.filter(r => r.done).length/T.length : 0; if (B.length && Math.abs(sh(A)-sh(B)) > .15) notes.push('Das Tagebuch war in den beiden Zeiträumen unterschiedlich vollständig.'); if (B.length % 7) notes.push('Die Zeiträume enthalten unterschiedlich viele Wochenendtage.'); notes.push('Jahreszeit, Urlaub oder Krankheit können ebenfalls eine Rolle spielen.');
  return { rows, base, end, last, elapsed: Math.max(0, B.length), notes };
}
