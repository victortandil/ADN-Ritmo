// Manos y dedos: se recorta cada mano de la imagen, se le buscan 21 puntos y con eso se mueven la muñeca y los dedos del personaje.
import { FilesetResolver, HandLandmarker } from '../lib/vision_bundle.mjs';
import { estado } from './cuerpo.js';
export { TomaManos, medirMano } from './dedos.js';
let D = null, carga = null, reloj = 0, conGpu = false; const LADO = 256;
async function crear(gpu) { const f = await FilesetResolver.forVisionTasks(new URL('../lib/wasm', import.meta.url).href), uno = () => HandLandmarker.createFromOptions(f, { baseOptions: { modelAssetPath: new URL('../modelos/hand_landmarker.task', import.meta.url).href, delegate: gpu ? 'GPU' : 'CPU' }, runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: .35, minHandPresenceConfidence: .4, minTrackingConfidence: .4 }); return [await uno(), await uno()]; }
/** Un detector por mano: cada uno sigue la suya y no se confunden. */
export function prepararManos() { return carga || (carga = (async () => { const c = document.createElement('canvas'); c.width = c.height = LADO; c.getContext('2d').fillRect(0, 0, LADO, LADO); const probar = async g => { D = await crear(g); for (const d of D) d.detectForVideo(c, ++reloj); }; if (estado().gpu && !window.__sinGPU) try { await probar(true); conGpu = true; return true; } catch (e) { console.warn('manos sin GPU', e); } conGpu = false; await probar(false); return true; })().catch(e => { carga = null; D = null; throw e; })); }
export function soltarManos() { const d = D; D = null; carga = null; d && d.forEach(x => x.close()); }
/** Un recorte por mano, uno al lado del otro. img: la misma imagen en la que se detectó el cuerpo; si está espejada, los recortes salen derechos. p: puntos del cuerpo (los de detectar()). Devuelve qué manos hay para buscar. */
export function recortar(img, p, espejo, atlas, fijo) {
  const w = img.width, h = img.height, g = atlas.getContext('2d', { alpha: false }); if (atlas.width !== LADO * 2) { atlas.width = LADO * 2; atlas.height = LADO; } const q = i => [p[i][0] * w, p[i][1] * h], med = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ho = med(q(11), q(12)), to = med(q(27), q(28)), cu = Math.hypot(ho[0] - to[0], ho[1] - to[1]), an = Math.hypot(q(11)[0] - q(12)[0], q(11)[1] - q(12)[1]);
  const S = Math.max(cu, an * 2.4); fijo.S = fijo.S ? fijo.S + (S - fijo.S) * .1 : S; g.fillStyle = '#777'; g.fillRect(0, 0, LADO * 2, LADO);
  return [[13, 15, 17, 19], [14, 16, 18, 20]].map(([co, mu, me, ind], i) => {
    if (p[mu][2] < .25) { fijo[i] = null; return false; } const m = q(mu), n = med(q(me), q(ind)), c = q(co), d = [m[0] - c[0], m[1] - c[1]], l = Math.hypot(...d) || 1, z = fijo.S * .36, X = m[0] + (n[0] - m[0]) * .5 + d[0] / l * z * .1, Y = m[1] + (n[1] - m[1]) * .5 + d[1] / l * z * .1; if (X < -z * .2 || Y < -z * .2 || X > w + z * .2 || Y > h + z * .2) { fijo[i] = null; return false; }
    const x0 = X - z / 2, y0 = Y - z / 2, a = Math.max(0, x0), b = Math.max(0, y0), e = Math.min(w, x0 + z), f = Math.min(h, y0 + z), k = LADO / z; if (e - a < 8 || f - b < 8) return false; g.save(); g.translate(i * LADO + (espejo ? LADO : 0), 0); if (espejo) g.scale(-1, 1); g.drawImage(img, a, b, e - a, f - b, (a - x0) * k, (b - y0) * k, (e - a) * k, (f - b) * k); g.restore(); const mx = (m[0] - x0) / z; fijo[i] = [espejo ? 1 - mx : mx, (m[1] - y0) / z]; return fijo[i];
  });
}
const chico = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = LADO; return c; });
/** Lee las dos manos de un par de recortes. Cada una: 63 números (x a la derecha, y hacia arriba, z hacia la cámara, en décimas de milímetro) o null. */
export function leer(atlas, hay) {
  if (D && conGpu && !estado().gpu) { soltarManos(); conGpu = false; prepararManos().catch(e => console.error('manos', e)); } if (!D) return [null, null]; reloj++; // si la GPU resultó mala para el cuerpo, tampoco se usa acá
  return [0, 1].map(i => {
    if (!hay[i]) return null; chico[i].getContext('2d', { alpha: false }).drawImage(atlas, i * LADO, 0, LADO, LADO, 0, 0, LADO, LADO); const r = D[i].detectForVideo(chico[i], reloj), W = r.worldLandmarks && r.worldLandmarks[0], L = r.landmarks && r.landmarks[0]; if (!W || Math.hypot(L[0].x - hay[i][0], L[0].y - hay[i][1]) > .3) return null; // si la muñeca cae lejos de donde debe estar, es la otra mano
    const o = new Int16Array(63); W.forEach((q, j) => { o[j * 3] = Math.round(q.x * 1e4); o[j * 3 + 1] = Math.round(-q.y * 1e4); o[j * 3 + 2] = Math.round(-q.z * 1e4); }); o.lado = r.handedness[0] && r.handedness[0][0]; return o;
  });
}
/** Junta las manos de una toma. Si el teléfono da, las lee en el momento; si no, guarda los recortes y los lee al terminar. */
export class Recolector {
  constructor(espejo) { this.espejo = espejo; this.fijo = []; this.L = []; this.atlas = document.createElement('canvas'); this.ms = 0; this.vistas = 0; this.enVivo = null; }
  /** Toma los recortes: hay que llamarlo antes de que se dibuje algo encima de la imagen. */
  tomar(img, p) { this.hay = p ? recortar(img, p, this.espejo, this.atlas, this.fijo) : null; }
  /** Devuelve las manos de este cuadro, si se leyeron. guarda: ya se está grabando. */
  cuadro(p, t, guarda) {
    if (!p || !this.hay) { this.fijo = []; if (guarda) this.L.push({ t, m: [null, null] }); return null; } const hay = this.hay, vivo = this.enVivo === null ? D && (this.vistas < 12 || this.ms < 16) : this.enVivo; let m = null;
    if (vivo && D) { const a = performance.now(); m = leer(this.atlas, hay); this.ms += (performance.now() - a - this.ms) * (this.vistas++ < 4 ? .6 : .12); }
    if (guarda) { if (this.enVivo === null) this.enVivo = window.__manosEnVivo ?? (!!D && this.vistas > 7 && this.ms < 16); const x = { t, m, hay }; this.L.push(x); if (!m && hay.some(Boolean)) x.foto = new Promise(r => this.atlas.toBlob(r, 'image/jpeg', .9)); } return m;
  }
  /** Lee lo que quedó pendiente y devuelve { t, d, ok } para guardar, o null si no se vio ninguna mano. */
  async terminar(a, b, avance = () => { }, sigue = () => true) {
    const L = this.L.filter(x => x.t >= a && x.t <= b); if (!L.length) return null; await prepararManos(); let reloj0 = performance.now(), n = 0;
    for (const x of L) { n++; if (!x.m) { x.m = [null, null]; const f = await x.foto; if (f) { const im = await createImageBitmap(f); this.atlas.getContext('2d', { alpha: false }).drawImage(im, 0, 0); im.close(); x.m = leer(this.atlas, x.hay); } x.foto = null; } if (performance.now() - reloj0 > 40) { avance(n / L.length); await new Promise(r => setTimeout(r)); if (!sigue()) return null; reloj0 = performance.now(); } }
    const o = { t: Float32Array.from(L, x => x.t), d: new Int16Array(L.length * 126), ok: new Uint8Array(L.length * 2) }; let v = 0; L.forEach((x, i) => x.m.forEach((m, k) => { if (m) { o.d.set(m, i * 126 + k * 63); o.ok[i * 2 + k] = 1; v++; } })); return v > 3 ? o : null;
  }
}
