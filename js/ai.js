// Optionale KI über die Claude API mit dem eigenen Schlüssel des Benutzers. Ohne Schlüssel und Einwilligung wird nichts gesendet.
// Direkter HTTP-Aufruf statt SDK, weil die App bewusst ohne Paketmanager und Build-Schritt auskommt.
const URL = 'https://api.anthropic.com/v1/messages';
export const MODEL = 'claude-opus-5-5';
async function call(key, body) {
  let r; try { r = await fetch(URL, { method:'POST', headers:{ 'content-type':'application/json', 'x-api-key':key, 'anthropic-version':'2026-10-21', 'anthropic-beta':'server-side-fallback-2026-07-01', 'anthropic-dangerous-direct-browser-access':'true' }, body: JSON.stringify({ model: MODEL, max_tokens: 16000, fallbacks: 'default', ...body }) }); } catch { throw new Error('Keine Verbindung zum KI-Dienst.'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(r.status === 401 ? 'Der API-Schlüssel wurde nicht akzeptiert.' : r.status === 429 ? 'Zu viele Anfragen. Bitte kurz warten.' : r.status >= 500 ? 'Der KI-Dienst ist gerade nicht erreichbar.' : j.error?.message || `Fehler ${r.status}`);
  if (j.stop_reason === 'refusal') throw new Error('Das KI-Modell hat diese Anfrage abgelehnt.'); if (j.stop_reason === 'max_tokens') throw new Error('Die Antwort war zu lang. Bitte die Frage eingrenzen.');
  return j.content.filter(b => b.type === 'text').map(b => b.text).join('');
}
const o = (properties) => ({ type:'object', properties, required:Object.keys(properties), additionalProperties:false }), num = { type:'number' }, str = { type:'string' }, nn = { type:['number','null'] }, arr = items => ({ type:'array', items });
const per100 = { kcal:nn, p:nn, c:nn, sugar:nn, f:nn, sat:nn, fib:nn, salt:nn };
const SCHEMA = {
  meal: o({ items: arr(o({ name:str, grams:num, grams_low:num, grams_high:num, preparation:str, per100:o(per100) })), hidden: arr(str), questions: arr(str), confidence: { type:'string', enum:['hoch','mittel','niedrig'] } }),
  label: o({ name:str, brand:str, basis: { type:'string', enum:['100g','100ml','portion'] }, portion_g:nn, per100:o(per100), allergens: arr({ type:'string', enum:['Gluten','Milch','Ei','Nüsse','Erdnuss','Soja','Fisch','Krebstiere','Sesam'] }), readable:{ type:'boolean' } }),
  receipt: o({ shop:str, date:{ type:['string','null'] }, total:nn, items: arr(o({ name:str, eur:num, grams:nn, food:{ type:'boolean' } })) }),
  fridge: o({ items: arr(o({ name:str, grams:nn })) }),
};
const PROMPT = {
  meal: 'Schätze die Mahlzeit auf dem Foto. Nenne jedes Lebensmittel auf Deutsch mit geschätzter Menge in Gramm und einer ehrlichen Spanne, dazu Nährwerte je 100 g im gezeigten Zustand (kcal und Gramm). Unter hidden stehen nicht sichtbare Kalorien wie Bratöl oder Soße, unter questions höchstens zwei Rückfragen, deren Antwort die Schätzung deutlich ändern würde. Unbekannte Werte sind null.',
  label: 'Lies die Nährwerttabelle ab. Übernimm nur, was lesbar ist, alles andere ist null. Rechne auf 100 g oder 100 ml um, falls nur Portionswerte angegeben sind. Wenn keine Tabelle erkennbar ist, setze readable auf false.',
  receipt: 'Lies den Kassenbon aus. Schreibe abgekürzte Artikelnamen verständlich auf Deutsch aus. Preise in Euro, Pfand und Rabatte nicht als Artikel. date im Format JJJJ-MM-TT.',
  fridge: 'Nenne die erkennbaren Lebensmittel auf Deutsch mit geschätzter Menge in Gramm, sonst null.',
};
export async function image(key, kind, b64, extra = []) {
  const content = [b64, ...extra].map(data => ({ type:'image', source:{ type:'base64', media_type:'image/jpeg', data } })); content.push({ type:'text', text: PROMPT[kind] + (extra.length ? ' Das zweite Foto zeigt die Essensreste danach. Gib nur die tatsächlich gegessene Menge an.' : '') });
  const txt = await call(key, { output_config:{ effort:'medium', format:{ type:'json_schema', schema:SCHEMA[kind] } }, messages:[{ role:'user', content }] }); try { return JSON.parse(txt); } catch { throw new Error('Die Antwort des KI-Modells war unvollständig.'); }
}
export const chat = (key, facts, history, question) => call(key, { output_config:{ effort:'medium' }, system:`Du bist der Ernährungsassistent einer App und antwortest auf Deutsch, per Du, knapp und in normalem Text ohne Markdown.
Alle Zahlen über den Benutzer stehen im folgenden JSON und wurden von der App berechnet. Verwende ausschließlich diese Zahlen und nenne den Zeitraum dazu. Fehlt eine Angabe, sag das. Rechne höchstens einfache Differenzen, und zeige sie dann.
Beschreibe statistische Zusammenhänge als Zusammenhänge, nicht als Ursachen. Stelle keine Diagnosen und empfiehl bei Beschwerden ärztlichen Rat. Mache keine Vorwürfe. Empfiehl keine sehr niedrige Kalorienzufuhr und kein extremes Fasten; bei Anzeichen einer Essstörung verweise freundlich auf fachliche Hilfe.

<daten>${JSON.stringify(facts)}</daten>`, messages:[...history, { role:'user', content:question }] });
export async function toJpeg(blob, max = 1280) { const b = await createImageBitmap(blob), s = Math.min(1, max/Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width*s; c.height = b.height*s; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return new Promise(r => c.toBlob(r, 'image/jpeg', .85)); }
export const b64 = blob => new Promise((a, b) => { const r = new FileReader(); r.onload = () => a(r.result.split(',')[1]); r.onerror = () => b(r.error); r.readAsDataURL(blob); });
