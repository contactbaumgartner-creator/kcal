// EAN-8/EAN-13-Erkennung. Nutzt BarcodeDetector, falls vorhanden, sonst den eigenen Decoder (z. B. Safari).
const L = ['3211','2221','2122','1411','1132','1231','1114','1312','1213','3112'].map(s => [...s].map(Number)), G = L.map(a => [...a].reverse());
const PAR = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
export const checksum = c => { const d = [...c].map(Number), k = d.pop(); return (10 - d.reverse().reduce((s, x, i) => s + x*(i%2 ? 1 : 3), 0)%10)%10 === k; };
const match = (r, sets) => { const t = r.reduce((a, b) => a+b, 0); let best = [9]; sets.forEach((S, s) => S.forEach((p, d) => { let e = 0; for (let i = 0; i < 4; i++) e += Math.abs(r[i]/t*7 - p[i]); if (e < best[0]) best = [e, d, s]; })); return best[0] < 1.7 ? best : null; };
function runsToCode(R, black) {
  for (const [n, half, mod] of [[59, 24, 95], [43, 16, 67]]) for (let i = black ? 0 : 1; i+n <= R.length; i += 2) {
    const W = R.slice(i, i+n), m = W.reduce((a, b) => a+b, 0)/mod, near = a => a.every(x => x > .4*m && x < 1.9*m); if (!near(W.slice(0, 3)) || !near(W.slice(3+half, 8+half)) || !near(W.slice(-3))) continue;
    let code = '', par = '', good = true;
    for (let k = 0; k < half && good; k += 4) { const x = match(W.slice(3+k, 7+k), n === 59 ? [L, G] : [L]); x ? (code += x[1], par += 'LG'[x[2]]) : good = false; }
    for (let k = 0; k < half && good; k += 4) { const x = match(W.slice(8+half+k, 12+half+k), [L]); x ? code += x[1] : good = false; }
    if (!good) continue; if (n === 59) { const f = PAR.indexOf(par); if (f < 0) continue; code = f+code; } if (checksum(code)) return code;
  } return null;
}
export function decodeLine(px) {
  const n = px.length, w = Math.max(12, n>>4), pre = [0]; for (let i = 0; i < n; i++) pre.push(pre[i]+px[i]); let mn = 255, mx = 0; for (const v of px) { if (v < mn) mn = v; if (v > mx) mx = v; } if (mx-mn < 40) return null;
  const bit = i => { const a = Math.max(0, i-w), b = Math.min(n, i+w), avg = (pre[b]-pre[a])/(b-a); return px[i] < Math.min(avg, (mn+mx)/2+20) ? 1 : 0; }, R = []; let c = bit(0), l = 0; const first = c;
  for (let i = 0; i < n; i++) { const b = bit(i); if (b === c) l++; else { R.push(l); c = b; l = 1; } } R.push(l);
  return runsToCode(R, first) || runsToCode([...R].reverse(), R.length%2 ? first : !first);
}
export function decodeImage({ data, width, height }) { const votes = {}; for (let k = 1; k < 24; k++) { const y = Math.floor(height*k/24)*width*4, g = new Uint8Array(width); for (let x = 0; x < width; x++) { const i = y+x*4; g[x] = data[i]*.3 + data[i+1]*.59 + data[i+2]*.11; } const c = decodeLine(g); if (c && (votes[c] = (votes[c] || 0)+1) >= 2) return c; } return null; }
export async function startCamera(video, onCode, signal) {
  const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } }), stop = () => st.getTracks().forEach(t => t.stop()); if (signal.aborted) return stop(); signal.addEventListener('abort', stop);
  video.srcObject = st; await video.play(); let det = null; try { if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('ean_13')) det = new BarcodeDetector({ formats: ['ean_13','ean_8','upc_a'] }); } catch {}
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  const tick = async () => { if (signal.aborted) return; try { let c = null; if (det) c = (await det.detect(video))[0]?.rawValue; if (!c && video.videoWidth) { cv.width = video.videoWidth; cv.height = video.videoHeight; cx.drawImage(video, 0, 0); c = decodeImage(cx.getImageData(0, 0, cv.width, cv.height)); } if (c && !signal.aborted) return onCode(c); } catch {} setTimeout(tick, 140); }; tick();
}
