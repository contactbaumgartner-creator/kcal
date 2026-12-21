// Lokaler Datenspeicher: IndexedDB, komplett im Gerät. S ist der Arbeitsstand im Speicher.
import { BASE_FOODS, BASE_RECIPES } from './foods.js';
export const STORES = ['foods','meals','weights','measures','activities','days','hydration','sleep','goals','recipes','photos','shopping','inventory','expenses','experiments','charts','plans','labs','audit'];
export const S = { rev: 0, profile: null, settings: {}, ...Object.fromEntries(STORES.map(s => [s, []])) };
const subs = new Set(); export const onChange = f => subs.add(f); const emit = () => { S.rev++; foodMap = null; subs.forEach(f => f()); };
let db, foodMap; const chan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('koerperbuch') : null;
const wrap = r => new Promise((a, b) => { r.onsuccess = () => a(r.result); r.onerror = () => b(r.error); });
const done = tx => new Promise((a, b) => { tx.oncomplete = () => { chan?.postMessage(1); a(); }; tx.onerror = tx.onabort = () => b(tx.error); });
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export async function open() {
  // Der Datenbankname stammt vom früheren App-Namen. Nicht ändern, sonst sind vorhandene Einträge nicht mehr auffindbar.
  const r = indexedDB.open('koerperbuch', 1);
  r.onupgradeneeded = () => { for (const s of [...STORES, 'kv']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); };
  db = await wrap(r); await reload(); if (chan) chan.onmessage = () => reload().then(emit);
}
async function reload() {
  const tx = db.transaction([...STORES, 'kv']), all = await Promise.all([...STORES, 'kv'].map(s => wrap(tx.objectStore(s).getAll())));
  STORES.forEach((s, i) => S[s] = all[i]); const kv = Object.fromEntries(all[STORES.length].map(x => [x.id, x.v])); S.profile = kv.profile || null; S.settings = kv.settings || {}; S.rev++; foodMap = null;
}
export async function kv(id, v) { S[id] = v; const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put({ id, v }); await done(tx); emit(); }
export const setting = (k, v) => kv('settings', { ...S.settings, [k]: v });
const AUDITED = new Set(['weights','measures','goals','labs','meals','sleep']);
export async function putMany(store, objs, { quiet, audit = true } = {}) {
  const tx = db.transaction([store, 'audit'], 'readwrite'), os = tx.objectStore(store), tz = Intl.DateTimeFormat().resolvedOptions().timeZone, idx = new Map(S[store].map((x, i) => [x.id, i])), log = [];
  for (const o of objs) {
    o.id ||= uid(); if (o.ts != null) o.tz ||= tz; const i = idx.get(o.id);
    if (i != null) { if (audit && AUDITED.has(store)) log.push({ id: uid(), at: Date.now(), store, ref: o.id, act: 'geändert', old: store === 'weights' ? S[store][i].kg : undefined }); S[store][i] = o; } else { idx.set(o.id, S[store].push(o)-1); }
    os.put(o);
  }
  for (const l of log) { tx.objectStore('audit').put(l); S.audit.push(l); }
  await done(tx); if (!quiet) emit(); return objs[0];
}
export const put = (store, o) => putMany(store, [o]);
export async function del(store, id) {
  const old = S[store].find(x => x.id === id); S[store] = S[store].filter(x => x.id !== id); const tx = db.transaction([store, 'audit'], 'readwrite'); tx.objectStore(store).delete(id);
  if (AUDITED.has(store)) { const l = { id: uid(), at: Date.now(), store, ref: id, act: 'gelöscht' }; tx.objectStore('audit').put(l); S.audit.push(l); }
  await done(tx); emit(); return old;
}
/** Mehrere Einträge auf einmal entfernen, zum Beispiel um einen Import rückgängig zu machen. */
export async function delMany(store, ids) { const g = new Set(ids), tx = db.transaction(store, 'readwrite'); S[store] = S[store].filter(x => !g.has(x.id)); for (const id of g) tx.objectStore(store).delete(id); await done(tx); emit(); }
export async function setDay(key, patch) { const d = S.days.find(x => x.id === key) || { id: key }; const n = { ...d, ...patch }; for (const k in n) if (n[k] === undefined) delete n[k]; return put('days', n); }
export async function wipe() { const tx = db.transaction([...STORES, 'kv'], 'readwrite'); for (const s of [...STORES, 'kv']) tx.objectStore(s).clear(); await done(tx); await reload(); emit(); }
export const flush = emit;
export const foods = () => { if (!foodMap) { foodMap = new Map(BASE_FOODS.map(f => [f.id, f])); for (const f of S.foods) foodMap.set(f.id, f); } return foodMap; };
export const recipes = () => [...S.recipes, ...BASE_RECIPES];
/** Tagebucheintrag speichert die Nährwerte als Kopie. Spätere Rezepturänderungen lassen ihn unverändert. */
export const item = (f, g, extra = {}) => ({ foodId: f.id, name: f.name, g, n: { ...f.n }, group: f.group, diet: f.diet, nova: f.nova, price: f.price, liquid: !!f.liquid, quality: f.quality, ver: f.version || 1, est: true, ...extra });
