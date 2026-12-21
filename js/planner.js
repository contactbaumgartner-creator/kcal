import { rng, sum } from './calc.js';
import { totals } from './calc.js';
const MEAT = { v:0, y:1, f:2, m:3, s:4 };
export function allowed(food, p = {}) {
  const d = p.diet || [], lvl = MEAT[food.diet];
  if (d.includes('vegan') && lvl > 0) return false; if (d.includes('vegetarisch') && lvl > 1) return false;
  if ((d.includes('halal') || d.includes('koscher')) && (food.diet === 's' || (d.includes('halal') && food.n.alc > .5))) return false;
  if ([...food.allergens || ''].some(a => (p.allergens || []).includes(a))) return false;
  return !(p.dislikes || []).some(x => x && food.name.toLowerCase().includes(x.toLowerCase()));
}
/** Rezept mit Lebensmitteln verbinden und Nährwerte je Portion rechnen. */
export function resolve(r, foods, scale = 1) {
  const items = r.items.map(i => { const f = foods.get(i.foodId); return f && { food: f, foodId: f.id, name: f.name, g: Math.round(i.g*scale/(r.servings || 1)), n: f.n, price: f.price }; }).filter(Boolean);
  const raw = sum(r.items.map(i => i.g)), cooked = r.cookedG || raw;
  return { ...r, items, t: totals(items), cost: sum(items.map(i => i.price == null ? null : i.price*i.g/100)), noPrice: items.filter(i => i.price == null).length, missing: r.items.length-items.length, gServing: cooked/(r.servings || 1)*scale };
}
export const usable = (r, foods, p) => r.items.every(i => { const f = foods.get(i.foodId); return f && allowed(f, p); });
/** Wochenplan: Zufallssuche mit Bewertungsfunktion. Kosten je Person, Ziel bezieht sich auf eine Person. */
export function planWeek({ recipes, foods, profile, goal, days = 7, people = 1, budget, maxMin = 60, stock = [], seed = 1 }) {
  const R = recipes.filter(r => r.min <= maxMin && usable(r, foods, profile)).map(r => resolve(r, foods)), by = s => R.filter(r => r.slot === s), B = by('breakfast'), M = by('main'), N = by('snack');
  if (!B.length || M.length < 2) return { error: 'Mit diesen Vorgaben passen zu wenige Rezepte. Lockere Kochzeit oder Ausschlüsse, oder lege eigene Rezepte an.' };
  const rnd = rng(seed), pick = a => a[Math.floor(rnd()*a.length)], have = new Set(stock), cap = budget ? budget/days/people : Infinity; let plan = [], used = {}, total = 0;
  for (let d = 0; d < days; d++) {
    let best = null, bs = Infinity;
    for (let k = 0; k < 350; k++) {
      const set = [pick(B), pick(M), pick(M), ...(N.length ? [pick(N)] : [])]; if (set[1] === set[2]) continue;
      const base = sum(set.map(r => r.t.kcal)), sc = Math.min(1.6, Math.max(.7, goal.kcal/base)), kc = base*sc, pr = sum(set.map(r => r.t.p))*sc, fi = sum(set.map(r => r.t.fib))*sc, co = sum(set.map(r => r.cost))*sc;
      const left = budget ? (budget/people-total)/(days-d) : Infinity;
      const s = Math.abs(kc-goal.kcal)/goal.kcal*6 + Math.max(0, goal.p-pr)/goal.p*5 + Math.max(0, (goal.fib || 30)-fi)/30 + (budget ? Math.max(0, co-Math.min(left, cap*1.4))/cap*12 : co*.03) + sum(set.map(r => (used[r.id] || 0)*.5)) - .15*set.flatMap(r => r.items).filter(i => have.has(i.foodId)).length;
      if (s < bs) { bs = s; best = { set, sc, kc, pr, co }; }
    }
    best.set.forEach(r => used[r.id] = (used[r.id] || 0)+1); total += best.co;
    plan.push({ meals: best.set.map((r, i) => ({ slot: ['breakfast','lunch','dinner','snack'][i], id: r.id, scale: Math.round(best.sc*20)/20 })), kcal: best.kc, p: best.pr, cost: best.co });
  }
  return { plan, cost: total*people, people };
}
// Rezepte rechnen mit gegarter Menge, eingekauft und gelagert wird roh: [Faktor, Name auf der Einkaufsliste]
const BUY = { nudeln:[.42,'Nudeln (trocken)'], vknudeln:[.42,'Vollkornnudeln (trocken)'], reis:[.36,'Reis (trocken)'], naturreis:[.4,'Naturreis (trocken)'], quinoa:[.36,'Quinoa (trocken)'], couscous:[.42,'Couscous (trocken)'], linsen:[.42,'Linsen (trocken)'], kichererbsen:[1,'Kichererbsen (Dose, abgetropft)'], kidneybohnen:[1,'Kidneybohnen (Dose, abgetropft)'], haehnchen:[1.35,'Hähnchenbrust'], rindhack:[1.35,'Rinderhackfleisch'], lachs:[1.2,'Lachsfilet'], kartoffeln:[1.1,'Kartoffeln'], spinat:[1.2,'Spinat'], brokkoli:[1.1,'Brokkoli'], blumenkohl:[1.1,'Blumenkohl'] };
export const buy = f => BUY[f.id.slice(2)] || [1, f.name];
export function shopping(plan, people, recipes, foods, inventory = []) {
  const need = {}; for (const d of plan) for (const m of d.meals) { const r = recipes.find(x => x.id === m.id); if (r) for (const i of resolve(r, foods, m.scale).items) need[i.foodId] = (need[i.foodId] || 0) + i.g*people; }
  return Object.entries(need).map(([id, g]) => { const f = foods.get(id), [k, name] = buy(f), have = sum(inventory.filter(x => x.foodId === id).map(x => x.g)), rest = Math.max(0, g*k-have); return { foodId: id, name, group: f.group, g: Math.ceil(rest/10)*10, have, eur: f.price == null ? null : f.price*rest/k/100 }; }).filter(x => x.g > 0).sort((a, b) => a.group.localeCompare(b.group, 'de'));
}
/** Vorschläge für das restliche Tagesbudget; bald ablaufende Vorräte zählen extra. */
export function suggest({ recipes, foods, profile, left, slot, stock = {}, limit = 4 }) {
  return recipes.filter(r => (!slot || r.slot === slot) && usable(r, foods, profile)).map(r => { const b = resolve(r, foods), sc = Math.min(1.4, Math.max(.6, left.kcal/b.t.kcal)), x = resolve(r, foods, sc), own = x.items.filter(i => i.foodId in stock), soon = own.filter(i => stock[i.foodId] <= 4);
    return { ...x, scale: sc, own: own.length, soon: soon.map(i => i.name), score: Math.abs(x.t.kcal-left.kcal)/Math.max(200, left.kcal)*3 + Math.max(0, left.p-x.t.p)/Math.max(20, left.p)*2 - own.length/x.items.length - soon.length*.8 }; }).filter(x => x.t.kcal <= left.kcal*1.12+40).sort((a, b) => a.score-b.score).slice(0, limit);
}
