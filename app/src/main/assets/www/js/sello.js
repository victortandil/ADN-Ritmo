// El sello: una huella impresa con los datos del baile. Mismos datos, mismo dibujo.
import { PARTES, RASGOS } from './analisis.js';
import { ritmo } from './ritmos.js';
const FILAS = { cadera: 5, torso: 4, piernaI: 4, piernaD: 4, brazoI: 4, brazoD: 4, cabeza: 3 };
export function huella(g, cx, cy, Rad, s, tinta = '#000') {
  const N = 240, filas = PARTES.flatMap(k => Array(FILAS[k]).fill(k)), M = filas.length, r = Array.from({ length: M }, () => new Float32Array(N)), ra = s.rasgos, mayor = Math.max(...PARTES.map(k => s.cuerpo[k]));
  for (let i = 0; i < N; i++) { let a = .9; for (let j = 0; j < M; j++) { const k = filas[j], e = s.curvas[k][(i + j) % N]; a += .5 + (.35 + .9 * s.cuerpo[k] / mayor) * e; r[j][i] = a; } }
  const fin = r[M - 1], prom = fin.reduce((a, b) => a + b, 0) / N; // el contorno conserva parte de la forma del baile
  const incl = (s.cuerpo.brazoD + s.cuerpo.piernaD - s.cuerpo.brazoI - s.cuerpo.piernaI) * 1.4, ancho = .74 + .16 * (ra.amplitud || 0), arco = .10 + .16 * (ra.rebote || 0);
  g.save(); g.translate(cx, cy); g.rotate(Math.max(-.35, Math.min(.35, incl))); g.strokeStyle = tinta; g.lineCap = 'round'; const paso = Rad / M;
  for (let j = 0; j < M; j++) { const k = filas[j], q = (j + 1) / M, P = []; let v = Float32Array.from(r[j], (x, i) => x / fin[i] * (.9 + .1 * Math.max(-1, Math.min(1.1, (fin[i] / prom - 1) * 3)))); for (let z = 0; z < 14; z++) v = v.map((x, i) => (v[(i + N - 2) % N] + 2 * x + v[(i + 2) % N]) / 4);
    for (let i = 0; i <= N; i++) { const t = i / N * Math.PI * 2 - Math.PI / 2, R = v[i % N] * Rad, ex = ancho * (.55 + .45 * q); P.push([Math.cos(t) * R * ex, Math.sin(t) * R - arco * Rad * (1 - q) + (Math.sin(t) > 0 ? .05 * Rad * q * Math.sin(t) : 0)]); }
    for (let i = 0; i < N; i++) { const e = s.curvas[k][(i + j) % N]; if (e < .05) continue; g.lineWidth = paso * (.26 + .46 * Math.min(1, e)); g.beginPath(); g.moveTo(...P[i]); g.lineTo(...P[i + 1]); g.stroke(); } }
  g.restore();
}
/** Fondo con las tintas de cada ritmo, fundidas como en un afiche de bailanta. */
export function tintas(g, w, h, ids) { const c = [...new Set(ids)].map(ritmo).filter(Boolean).flatMap(r => [r.a, r.b]); if (!c.length) c.push('#23B5F5', '#FF9BC4'); const d = g.createLinearGradient(0, 0, 0, h); c.forEach((x, i) => d.addColorStop(c.length > 1 ? i / (c.length - 1) : 0, x)); g.fillStyle = d; g.fillRect(0, 0, w, h); }
export const degrade = ids => { const c = [...new Set(ids)].map(ritmo).filter(Boolean).flatMap(r => [r.a, r.b]); return `linear-gradient(${(c.length ? c : ['#23B5F5', '#FF9BC4']).join(',')})`; };
export const nombresRitmos = ids => [...new Set(ids)].map(i => (ritmo(i) || { n: 'Otro ritmo' }).n);
/** Escribe una palabra tan grande como entre en el renglón. Devuelve el alto usado por las mayúsculas. */
export function renglon(g, txt, x, y, w, hmax, centro) { g.font = '800 100px Baloo'; const t = Math.min(hmax / .64, w / g.measureText(txt).width * 100), a = t * .64; g.font = `800 ${t}px Baloo`; g.textBaseline = 'alphabetic'; g.textAlign = centro ? 'center' : 'left'; g.fillText(txt, centro ? x + w / 2 : x, y + a); return a; }
export const fechaTxt = t => new Date(t).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
export async function afiche(s, W = 1080, H = 1350) {
  await Promise.all(['800 100px Baloo', '600 30px Baloo'].map(f => document.fonts.load(f, 'Añ'))); const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), m = W * .056, ids = s.ritmos;
  tintas(g, W, H, ids); g.fillStyle = '#000'; const alto = renglon(g, 'ADN RITMO', m, m, W - 2 * m, H * .075, true);
  const nom = (s.nombre || 'Sin nombre').toUpperCase(), hn = H * .085, pie = W * .03, yG = H - m - W * .062, yN = yG - W * .035 - pie - W * .03 - hn;
  const y0 = m + alto + W * .03, y1 = yN - W * .035, R = Math.min((y1 - y0) / 2.12, (W - 2 * m) / 1.72); huella(g, W / 2, (y0 + y1) / 2, R, s);
  renglon(g, nom, m, yN, W - 2 * m, hn, true);
  g.font = `600 ${pie}px Baloo`; g.textBaseline = 'top'; const yT = yN + hn + W * .022, fe = fechaTxt(s.id), wf = g.measureText(fe).width; g.textAlign = 'right'; g.fillText(fe, W - m, yT); g.textAlign = 'left'; let rt = nombresRitmos(ids).join(', '); while (g.measureText(rt).width > W - 2 * m - wf - 40 && rt.length > 4) rt = rt.replace(/…$/, '').slice(0, -1) + '…'; g.fillText(rt, m, yT);
  // la secuencia: siete franjas, una por rasgo, con el espesor de cada valor
  const an = (W - 2 * m) / RASGOS.length; RASGOS.forEach((r, i) => { const v = s.rasgos[r.id], x = m + i * an; g.fillStyle = '#000'; g.fillRect(x, yG, an - W * .012, W * .062); if (v == null) { g.fillStyle = '#fff8'; g.font = `800 ${W * .031}px Baloo`; g.textBaseline = 'alphabetic'; g.fillText(r.k + ' –', x + W * .008, yG + W * .034); return; } g.fillStyle = '#fff'; g.fillRect(x + W * .008, yG + W * .044, (an - W * .028) * Math.max(.04, v), W * .009); g.font = `800 ${W * .031}px Baloo`; g.textBaseline = 'alphabetic'; g.fillText(r.k + Math.min(9, Math.floor(v * 10)), x + W * .008, yG + W * .034); });
  return c;
}
