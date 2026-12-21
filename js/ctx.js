import { S, foods, recipes } from './store.js'; import * as A from './analysis.js'; import * as C from './calc.js'; import { h, icon } from './dom.js'; import { dShort, dMed } from './fmt.js';
export const UI = { view:'today', day:null, body:'weight', stats:'over', more:null, per:'30', cmp:false, from:null, to:null, chat:[], sim:null, cust:null, edit:false };
export const views = {}; let r = () => {}; export const setRender = f => r = f; export const render = () => r();
export function go(view, x = {}) { Object.assign(UI, { view, edit:false }, x); const s = view === 'more' && UI.more ? '/'+UI.more : view === 'stats' ? '/'+UI.stats : view === 'body' ? '/'+UI.body : ''; const n = '#'+view+s; if (location.hash !== n) history.pushState(null, '', n); r(); scrollTo(0, 0); document.getElementById('main').focus({ preventScroll:true }); }
export const goal = (k = A.today(S)) => A.goalAt(S, k) || C.target(S.profile, A.currentWeight(S), A.tdeeNow(S));
export const PER = { '7':'7 Tage', '14':'14 Tage', '30':'30 Tage', '90':'90 Tage', '182':'6 Monate', '365':'12 Monate', week:'Diese Woche', month:'Dieser Monat', year:'Dieses Jahr', today:'Heute', yesterday:'Gestern', all:'Alles', custom:'Eigener Zeitraum' };
export function range(p = UI.per) { const t = A.today(S), y = C.addDays(t, -1), wd = (C.keyDate(t).getDay()+6)%7; if (+p) return [C.addDays(t, -p), y]; return { week:[C.addDays(t, -wd), t], month:[t.slice(0, 8)+'01', t], year:[t.slice(0, 4)+'-01-01', t], today:[t, t], yesterday:[y, y], all:[A.firstDay(S), y], custom:[UI.from || C.addDays(t, -30), UI.to || y] }[p]; }
export const prevRange = ([a, b]) => { const n = C.dayDiff(a, b)+1; return [C.addDays(a, -n), C.addDays(a, -1)]; };
export const seg = (items, cur, act) => h`<div class="seg" role="tablist">${Object.entries(items).map(([k, l]) => h`<button role="tab" data-a="${act}" data-x="${k}" aria-selected="${String(k === cur)}">${l}</button>`)}</div>`;
export const empty = (t, btn, act, x = '') => h`<div class="empty"><p>${t}</p>${btn && h`<button class="btn" data-a="${act}" data-x="${x}">${btn}</button>`}</div>`;
export const back = t => h`<div class="top"><div class="row nowrap"><button class="ib" data-a="more" data-x="" aria-label="Zurück">${icon('left')}</button><h1>${t}</h1></div></div>`;
export { S, foods, recipes };
