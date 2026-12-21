export const fmt = (v, d = 0) => v == null || !Number.isFinite(+v) ? '–' : (+v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const sgn = (v, d = 0) => v == null ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '±') + fmt(Math.abs(v), d);
export const clock = h => { if (h == null) return '–'; const m = Math.round(h*60), x = ((m%1440)+1440)%1440; return `${Math.floor(x/60)}:${String(x%60).padStart(2, '0')}`; };
const kd = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m-1, d, 12); };
export const dShort = k => kd(k).toLocaleDateString('de-DE', { day:'numeric', month:'numeric' }), dLong = k => kd(k).toLocaleDateString('de-DE', { weekday:'long', day:'numeric', month:'long' }), dMed = k => kd(k).toLocaleDateString('de-DE', { day:'numeric', month:'short', year:'numeric' });
export const hm = ts => new Date(ts).toLocaleTimeString('de-DE', { hour:'2-digit', minute:'2-digit' });
export const val = (m, v) => v == null ? '–' : m.u === 'Uhr' ? clock(v) : `${fmt(v, m.d)}${m.u ? (m.u[0] === '/' ? '' : ' ') + m.u : ''}`;
