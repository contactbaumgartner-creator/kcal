// Direkte Verbindung zu Bluetooth-Waagen (Web Bluetooth). Die Übertragungsformate sind nicht offiziell,
// die Angaben stammen aus den freien Projekten openScale und ble-scale-sync. Eigene Umsetzung, ohne übernommenen Code.
const u16 = (b, i) => b[i]*256 + b[i+1], u16le = (b, i) => b[i] + b[i+1]*256;
export const sumCheck = a => [...a, a.reduce((x, y) => x+y, 0) & 255];
export const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join(' ');
const sane = kg => kg >= 5 && kg <= 300;

// Die Protokolle kennen weder Browser noch Oberfläche. ctx: send(kanal, bytes), live(kg), final({kg, ohm}), later(fn, ms), now(), person, name
function qn(ctx) {
  const EPOCH = 946684800, renpho = /^renpho-scale$/i.test(ctx.name || ''), start = Math.floor(ctx.now()/1000)-EPOCH;
  let type = null, factor = 100, classic = false, setup = false, asked = false, best = null, seen = false, done = false, tries = 0;
  const time = () => { const t = Math.floor(ctx.now()/1000)-EPOCH; return [t & 255, t>>>8 & 255, t>>>16 & 255, t>>>24 & 255]; }, cmd = a => ctx.send('cmd', sumCheck(a));
  const finish = r => { if (done || !r) return; done = true; ctx.final(r); };
  const ask = () => { if (!done && tries++ < 10) cmd([0x22, 6, type, 0, 3]); };
  // Anmelden und Messung anfordern. Der Befehl a0 0d 04 aus openScale fehlt hier mit Absicht: Er löscht Benutzer auf der Waage.
  const request = () => {
    if (asked || done) return; asked = true;
    if (renpho && type === 255) { const mm = Math.round(Math.min(240, Math.max(40, ctx.person.height))*10); cmd([0xa0, 0x0d, 2, 0xfe, 0xff, 0xee, ctx.person.sex === 'm' ? 0 : 1, ctx.person.age & 255, mm>>8, mm & 255, 4, 2]); }
    else cmd([0xa0, 0x0d, 2, 1, 0, 8, 0, 0x21, 6, 0xb8, 4, 2]);
    ask(); const again = () => { if (!seen && !best && !done) { ask(); ctx.later(again, 10000); } }; ctx.later(again, 10000);
  };
  return { start() {}, on(ch, b) {
    if (b.length < 3) return; type ??= b[2]; const va = renpho && type === 255;
    if (b[0] === 0x12 && b.length > 10) {
      factor = b[10] & 1 ? 100 : 10; classic = b.length < 18; type = b[2];
      if (!setup) { setup = true; cmd([0x13, 9, type, 1, 0x10, 0, 0, 0]); ctx.send('time', [2, ...time()]); }
    } else if (b[0] === 0x14) {
      const w = Math.round((ctx.person.weight || 70)*100); cmd([0x20, 8, type, ...time()]); cmd([0xa2, 6, 1, w>>8, w & 255]); // Vergleichsgewicht für die Benutzererkennung
      ctx.later(() => { if (!seen) request(); }, 3000); // manche Waagen fragen nicht von selbst nach
    } else if (b[0] === 0x21) request();
    else if (b[0] === 0x10 && b.length >= 10) {
      const alt = !classic && b[4] <= 2 && b.length >= 11 && (factor === 10 || b.length >= 14), raw = u16(b, alt ? 5 : 3), r = u16(b, alt ? 7 : 6), stable = alt ? (type === 255 ? b[4] === 2 : b[4] > 0) : b[5] === 1;
      let kg = raw/factor; if (kg >= 250) kg /= 10; if (!sane(kg)) return; seen = true; if (!done) ctx.live(kg); if (!stable) return;
      cmd([0x1f, 5, type, 0x10]);
      const ohm = r > 0 && !va ? (type === 255 && !classic ? r/10 : r) : null;
      if (ohm) return finish({ kg, ohm }); if (!best) ctx.later(() => finish(best), 4000); best = { kg, ohm:null }; // Der Widerstand kommt manchmal ein paar Sekunden später
    } else if (b[0] === 0x23 && !done && !best) { // gespeicherte Messung, nur wenn sie gerade eben entstanden ist
      if (b.length < 17) return void ctx.later(ask, 5000);
      const o = classic ? 5 : 6, at = u16le(b, o) + u16le(b, o+2)*65536, kg = u16(b, o+4)/100; if (at+90 < start || at > start+600 || !sane(kg)) return;
      best = { kg, ohm: va ? null : u16(b, o+6) || null }; ctx.later(() => finish(best), 8000);
    }
  } };
}
function aa55(ctx) {
  const simple = /^(es-26bb|r-a0)/i.test(ctx.name || ''), f = (cmd, p) => sumCheck([0x55, 0xaa, cmd, p.length>>8, p.length & 255, ...p]);
  let last = null, ohm = null, buf = [], setup = 0, done = false; const finish = () => { if (!done && last) { done = true; ctx.final({ kg:last, ohm }); } };
  const person = kg => { const [y, m, d] = (ctx.person.birth || '1985-01-01').split('-').map(Number), mm = Math.round(ctx.person.height*10), w = Math.round(kg*100); return f(0x96, [ctx.person.sex === 'm' ? 0x11 : 0x21, y>>8, y & 255, m, d, mm>>8, mm & 255, 0, 0, w>>8, w & 255, 0xaa, 1, 5]); };
  const set = kg => { if (sane(kg)) { last = kg; if (!done) ctx.live(kg); } };
  const frame = b => {
    const c = b[2];
    if (c === 0x17 && setup === 0 && !simple) { setup = 1; ctx.send('cmd', person(ctx.person.weight || 70)); }
    else if (c === 0x16 && setup === 1) { setup = 2; ctx.send('cmd', f(0x90, [1, 0, b[5] === 1 ? 1 : 0, 0])); }
    else if (c === 0x14 && b.length >= 12) { set(u16(b, 8)/100); if (simple && (b[5] === 1 || b[5] === 0x11)) { ohm = u16(b, 10) || null; finish(); } }
    else if (c === 0x19 && b.length >= 17 && !simple) { set(u16(b, 11)/100); ohm = u16(b, 13) || ohm; ctx.send('cmd', f(0x99, [1])); ctx.send('cmd', person(last || 70)); }
    else if (c === 0x18 && b.length >= 16 && !simple) { set(u16(b, 10)/100); ohm = u16(b, 12) || ohm; ctx.send('cmd', person(last || 70)); ctx.send('cmd', person(last || 70)); finish(); }
    else if (c === 0x11 && b[5] === 0 && !simple) finish();
  };
  return { start() { if (simple) return ctx.send('cmd', f(0x90, [1, 0, 0, 0])); const t = Math.floor(ctx.now()/1000); ctx.send('cmd', f(0x97, [1, 0, 0, t>>>24 & 255, t>>>16 & 255, t>>>8 & 255, t & 255, 1, 6])); },
    on(ch, b) {
      if (b[0] === 0xad) buf = [...b.slice(3)]; else if (b[0] === 0xaf) buf.push(...b.slice(3)); else if (b[0] === 0x55) buf = [...b]; else return;
      while (buf.length >= 6 && buf[0] === 0x55 && buf[1] === 0xaa) { const n = 6+u16(buf, 3); if (buf.length < n) return; const x = buf.splice(0, n); if (sumCheck(x.slice(0, -1)).at(-1) === x.at(-1)) frame(x); }
    } };
}
function sig(ctx) { // Bluetooth-Standarddienst „Weight Scale“, dazu die Renpho-Abwandlung mit 0,05-kg-Schritten
  const own = /qn|renpho/i.test(ctx.name || ''); let last = null, done = false, n = 0; const finish = () => { if (!done && last) { done = true; ctx.final({ kg:last, ohm:null }); } };
  return { start() { const d = new Date(ctx.now()), y = d.getFullYear(); ctx.send('clock', [y & 255, y>>8, d.getMonth()+1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds(), d.getDay() || 7, 0, 0]); if (own) ctx.send('ucp', [2, 0xaa, 0x0f, 0x27]); },
    on(ch, b) {
      if (ch !== 'weight' || b.length < 3) return; const raw = u16le(b, 1); if (!raw) return finish(); const legacy = own && b[0] === 0x2e;
      const kg = own ? (b[0] & 1 && !legacy ? raw/10*.45359237 : raw/20) : (b[0] & 1 ? raw/100*.45359237 : raw/200); if (!sane(kg)) return; last = +kg.toFixed(2); if (!done) ctx.live(last);
      if (!own || legacy || (b[0] & 0x60) === 0x20) return finish(); const k = ++n; if ((b[0] & 0xfe) !== 0x0e) ctx.later(() => k === n && finish(), 8000);
    } };
}
const VERSION = 3;
export const PROTO = { qn, aa55, sig };

const full = n => `0000${n.toString(16).padStart(4, '0')}-0000-1000-8000-00805f9b34fb`;
const SERVICES = [0xffe0, 0xfff0, 0x1a10, 0x181d, 0x181b, 0x181c, 0x1805, 0xae00, 0x180a, 0x180f];
export const supported = () => !!(globalThis.navigator?.bluetooth && isSecureContext);
let active = null; export const stop = () => { const a = active; active = null; a?.(); };
// Öffnet die Geräteauswahl und liefert die Messung. on: status(text), live(kg), log(zeile)
export async function measure(person, on, all = false) {
  stop(); const opt = { optionalServices: SERVICES.map(full) }, names = ['QN-Scale','RENPHO','Renpho','renpho','ES-','R-A','FIT','seb-','113360_'];
  const device = await navigator.bluetooth.requestDevice(all ? { acceptAllDevices:true, ...opt } : { filters: [...[0xffe0, 0xfff0, 0x1a10, 0x181d, 0x181b, 0xae00].map(s => ({ services:[full(s)] })), ...names.map(namePrefix => ({ namePrefix }))], ...opt });
  const t0 = Date.now(), log = l => on.log(`${((Date.now()-t0)/1000).toFixed(1).padStart(5)} ${l}`); on.status('Verbindung wird aufgebaut …'); on.log(`KCAL Waage ${VERSION}, Gerät: ${device.name || 'ohne Namen'}`);
  return new Promise((ok, fail) => {
    const timers = new Set(); let over = false, wait;
    const end = (f, v) => { if (over) return; over = true; if (f === fail) log(`Ende: ${v.name || ''} ${v.message}`); timers.forEach(clearTimeout); clearTimeout(wait); if (active === cancel) active = null; device.removeEventListener('gattserverdisconnected', gone); setTimeout(() => { try { device.gatt.disconnect(); } catch {} }, 600); f(v); };
    const cancel = () => end(fail, Object.assign(new Error('Abgebrochen.'), { name:'AbortError' })), gone = () => end(fail, new Error('Die Waage hat die Verbindung beendet, bevor eine fertige Messung ankam. Schließe die Renpho-App und versuche es noch einmal.'));
    active = cancel; device.addEventListener('gattserverdisconnected', gone);
    const idle = () => { clearTimeout(wait); wait = setTimeout(() => end(fail, new Error('Von der Waage kamen keine verwertbaren Daten. Das Protokoll unten hilft, dein Modell zu ergänzen.')), 60e3); };
    (async () => {
      const gatt = await device.gatt.connect(), chars = {}; let kind = null;
      for (const s of await gatt.getPrimaryServices()) { let cs = []; try { cs = await s.getCharacteristics(); } catch {} for (const c of cs) { const k = c.uuid.slice(4, 8); on.log(`${s.uuid.slice(4, 8)}/${k} ${['read','write','writeWithoutResponse','notify','indicate'].filter(p => c.properties[p]).join(',')}`); chars[s.uuid.slice(4, 8)+k] = c; } }
      const has = k => Object.keys(chars).some(x => x.startsWith(k)); kind = has('1a10') ? 'aa55' : has('ffe0') || has('fff0') ? 'qn' : has('181d') ? 'sig' : null;
      if (!kind) throw new Error('Dieses Gerät sendet in einem Format, das KCAL noch nicht kennt. Das Protokoll unten hilft, es zu ergänzen.');
      const W = { qn:{ cmd:['fff0fff2','ffe0ffe3'], time:['fff0fff2','ffe0ffe4'] }, aa55:{ cmd:['1a102a11'] }, sig:{ clock:['18052a2b'], ucp:['181c2a9f'] } }[kind], R = { qn:{ fff0fff1:'data', ffe0ffe1:'data', ffe0ffe2:'misc' }, aa55:{ '1a102a10':'data' }, sig:{ '181d2a9d':'weight', '181c2a9f':'ucp' } }[kind];
      let queue = Promise.resolve();
      const p = PROTO[kind]({ name:device.name, person, now:Date.now, later:(f, ms) => timers.add(setTimeout(f, ms)), live:kg => { on.live(kg); on.status('Bleib ruhig stehen …'); }, final:r => { log(`Ergebnis ${r.kg} kg, Widerstand ${r.ohm ?? 'unbekannt'}`); end(ok, { ...r, kg:+r.kg.toFixed(2), device:device.name || 'Bluetooth-Waage' }); },
        send(ch, bytes) { const c = W[ch].map(k => chars[k]).find(Boolean); if (!c) return; queue = queue.then(() => { log(`→ ${hex(bytes)}`); const v = Uint8Array.from(bytes); return (kind === 'qn' ? c.properties.writeWithoutResponse : !c.properties.write) ? c.writeValueWithoutResponse(v) : c.writeValueWithResponse(v); }).then(() => new Promise(r => setTimeout(r, 120))).catch(e => log(`Schreiben fehlgeschlagen: ${e.message}`)); } });
      let n = 0; for (const [k, ch] of Object.entries(R)) if (chars[k]) { try { chars[k].addEventListener('characteristicvaluechanged', e => { const v = e.target.value, b = new Uint8Array(v.buffer, v.byteOffset, v.byteLength); idle(); log(`← ${hex(b)}`); if (!over) p.on(ch, b); }); await chars[k].startNotifications(); n++; } catch (e) { log(`${k}: ${e.message}`); } }
      if (!n) throw new Error('Die Waage erlaubt KCAL nicht, die Messwerte zu empfangen.');
      idle(); on.status('Verbunden. Steig jetzt barfuß auf die Waage und bleib stehen. Falls du schon draufstehst, steig kurz ab und wieder auf.'); p.start();
    })().catch(e => end(fail, e));
  });
}
