// Detección del cuerpo en el propio teléfono (MediaPipe) y dibujo del esqueleto.
export { esqueleto, TINTAS } from './cuerpo-dibujo.js';
import { FilesetResolver, PoseLandmarker } from '../lib/vision_bundle.mjs';
let det, tipo = '', gpu = true, carga, det2 = null;
async function crear(m, g) {
  const f = await FilesetResolver.forVisionTasks(new URL('../lib/wasm', import.meta.url).href);
  return PoseLandmarker.createFromOptions(f, { baseOptions: { modelAssetPath: new URL(`../modelos/pose_landmarker_${m}.task`, import.meta.url).href, delegate: g ? 'GPU' : 'CPU' }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5 });
}
/** Carga el modelo preciso y, si el teléfono no llega, el liviano. */
export function preparar() {
  return carga || (carga = (async () => {
    const c = document.createElement('canvas'); c.width = 360; c.height = 640; c.getContext('2d').fillRect(0, 0, 360, 640);
    const medir = () => { let t = 0; for (let i = 0; i < 6; i++) { const a = performance.now(); det.detectForVideo(c, ++reloj); if (i > 2) t += performance.now() - a; } return t / 3; };
    const M = recordado() || 'full'; try { if (window.__sinGPU) throw new Error('prueba sin GPU'); if (juicio() === 'no') throw new Error('en este teléfono la GPU no da bien'); det = await crear(M, true); tipo = M; medir(); } catch (e) { console.warn('sin GPU', e); gpu = false; det = await crear(M, false); tipo = M; }
    if (tipo === 'full' && medir() > 34) { try { const l = await crear('lite', gpu); det.close(); det = l; tipo = 'lite'; medir(); } catch (e) { console.warn('modelo liviano', e); } }
    if (gpu && !juicio()) crear('lite', false).then(d => { testigo = d; }).catch(e => console.warn('testigo', e));
    return estado();
  })().catch(e => { carga = null; throw e; }));
}
const recordado = () => { try { return localStorage.getItem('adn.modelo'); } catch (_) { return null; } };
// ¿La GPU de este teléfono calcula bien? Hay algunas que devuelven puntos corridos o temblando sin dar ningún error. Se compara con el procesador común, sobre la imagen real y con alguien adelante.
let testigo = null, notas = [], ultima = 0; const CLAVE = 'adn.gpu2', FIJOS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26], juicio = () => { try { return localStorage.getItem(CLAVE); } catch (_) { return null; } };
function comparar(img, l) {
  if (!testigo || !gpu || cambiando) return; const t = performance.now(); if (t - ultima < 140) return; ultima = t; const r = testigo.detectForVideo(img, ++reloj).landmarks[0], ms = performance.now() - t; if (!r) return; // si el testigo tampoco ve a nadie, no se aprende nada
  const as = img.width / img.height, S = Math.hypot((r[11].x + r[12].x - r[23].x - r[24].x) / 2 * as, (r[11].y + r[12].y - r[23].y - r[24].y) / 2) || 1, D = FIJOS.filter(i => r[i].visibility > .6 && r[i].x > 0 && r[i].x < 1 && r[i].y < 1); if (D.length < 6 || S < .06) return;
  notas.push({ e: l ? D.reduce((s, i) => s + Math.min(1, Math.hypot((l[i].x - r[i].x) * as, l[i].y - r[i].y) / S), 0) / D.length : 1, ms }); if (notas.length < 9) return; // error medio, en largos de torso
  const med = k => notas.map(n => n[k]).sort((a, b) => a - b)[4], e = med('e'), v = med('ms'), mal = e > .11; console.log('GPU contra procesador: diferencia', e.toFixed(3), 'ms', v.toFixed(0), mal ? 'se deja de usar' : 'bien'); try { localStorage.setItem(CLAVE, mal ? 'no' : 'si'); localStorage.setItem('adn.gpu.nota', `${e.toFixed(3)} / ${v.toFixed(0)} ms`); } catch (_) { }
  if (!mal) { const d = testigo; testigo = null; setTimeout(() => d.close(), 0); return; } alProcesador(v);
}
/** Pasa todo al procesador común. Si es rápido, con el modelo preciso. */
async function alProcesador(ms) {
  cambiando = true; const viejo = det, viejo2 = det2; det = testigo; testigo = null; tipo = 'lite'; gpu = false; try { localStorage.setItem('adn.modelo', 'lite'); } catch (_) { }
  try { if (viejo2) { const d = await crear('lite', false); if (det2) det2 = d; else d.close(); viejo2.close(); } setTimeout(() => viejo.close(), 0); if (ms < 15 && !viejo2) { const f = await crear('full', false), l = det; det = f; tipo = 'full'; try { localStorage.setItem('adn.modelo', 'full'); } catch (_) { } setTimeout(() => l.close(), 0); } } catch (e) { console.error('cambio a procesador', e); } finally { cambiando = false; }
}
/** Con la persona quieta el detector igual varía un poco: los cambios chiquitos se amortiguan y los movimientos de verdad pasan enteros. */
const memoria = new Map(); function calmar(p, k, as) {
  const a = memoria.get(k), t = performance.now(), S = Math.hypot((p[11][0] + p[12][0] - p[23][0] - p[24][0]) / 2 * as, (p[11][1] + p[12][1] - p[23][1] - p[24][1]) / 2) || .1; if (a && t - a.t < 250) p.forEach((q, i) => { const o = a.p[i], d = Math.hypot((q[0] - o[0]) * as, q[1] - o[1]) / S, w = Math.max(.3, Math.min(1, d / .045)); q[0] = o[0] + (q[0] - o[0]) * w; q[1] = o[1] + (q[1] - o[1]) * w; }); memoria.set(k, { t, p: p.map(q => [q[0], q[1]]) }); return p;
}
/** A contraluz la persona queda oscura. Si no aparece nadie, se prueba también con la imagen aclarada, y se sigue con la que funcione. */
let clara = null, claro = false, ciego = 0; function mirar(img) {
  if (ciego > 4) claro = !claro; if (!claro) return img; clara = clara || document.createElement('canvas'); if (clara.width !== img.width || clara.height !== img.height) { clara.width = img.width; clara.height = img.height; } const g = clara.getContext('2d', { alpha: false }); g.globalCompositeOperation = 'source-over'; g.drawImage(img, 0, 0); g.globalCompositeOperation = 'screen'; g.drawImage(img, 0, 0); return clara;
}
let cambiando = false;
/** Con una persona a la vista el trabajo es mayor que en la medición inicial: si no alcanza la velocidad, pasa al modelo liviano y lo recuerda. */
export async function aligerar(recordar = true) { if (cambiando || testigo || tipo !== 'full') return; cambiando = true; try { const l = await crear('lite', gpu), l2 = det2 && await crear('lite', gpu), v = det, v2 = det2; det = l; if (l2) det2 ? det2 = l2 : l2.close(); tipo = 'lite'; setTimeout(() => { v.close(); l2 && v2 && v2.close(); }, 0); if (recordar) try { localStorage.setItem('adn.modelo', 'lite'); } catch (_) { } console.log('modelo liviano por velocidad'); } catch (e) { console.warn('modelo liviano', e); } }
export const estado = () => ({ tipo, gpu });
let reloj = 0;
const talla = m => { const d = k => (m[11][k] + m[12][k] - m[27][k] - m[28][k]) / 2; return Math.hypot(d('x'), d('y'), d('z')); }; // de hombros a tobillos, en metros
const PAR = [[1, 4], [2, 5], [3, 6], [7, 8], [9, 10], [11, 12], [13, 14], [15, 16], [17, 18], [19, 20], [21, 22], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32]];
/** Devuelve 33 puntos [x, y, visibilidad, cercanía] o null. x e y en fracción de la imagen; la cercanía, en metros hacia la cámara desde la cadera (es una estimación del modelo). espejo: la imagen está dada vuelta. */
export function detectar(img, espejo) {
  reloj = Math.max(reloj + 1, Math.round(performance.now())); const vista = mirar(img), r = det.detectForVideo(vista, reloj), l = r.landmarks && r.landmarks[0]; comparar(vista, l); if (!l) { ciego++; return null; } ciego = 0;
  const m = r.worldLandmarks && r.worldLandmarks[0], p = l.map((q, i) => [q.x, q.y, q.visibility, m ? -m[i].z : 0]); p.cuerpo = m ? talla(m) : 0; calmar(p, 'uno', img.width / img.height); if (espejo) for (const [a, b] of PAR) { const t = p[a]; p[a] = p[b]; p[b] = t; } return p;
}
/** El detector sigue lo último que vio; si se quedó enganchado con algo que no era la persona, esto lo hace buscar de nuevo. */
export async function buscarDeNuevo() { for (const d of [det, det2]) if (d) try { await d.setOptions({ numPoses: 1 }); } catch (e) { console.warn('detector', e); } }
/** De a dos: un detector para cada mitad de la imagen. Es más confiable que pedirle dos personas a uno solo, y nadie se confunde con el de al lado. */
export async function dePares(si) { if (!si) { const v = det2; det2 = null; mitad = null; v && v.close(); return; } await preparar(); det2 = det2 || await crear(tipo, gpu); mitad = [0, 1].map(() => document.createElement('canvas')); }
let mitad = null; const PARTE = .56, corto = [0, 0]; // las mitades se pisan un poco, para que un brazo abierto no quede cortado; si una agarra al de al lado, se achica un rato
/** Las personas que se ven, sobre la imagen sin espejar: una, o la de la izquierda y la de la derecha. */
export function detectarVarios(img) {
  reloj = Math.max(reloj + 1, Math.round(performance.now())); const uno = (d, c, x0, k) => { const l = d.detectForVideo(c, reloj).landmarks[0]; if (d === det) comparar(c, l); return l ? l.map(q => [x0 + q.x * k, q.y, q.visibility]) : null; }, as = img.width / img.height; if (!mitad) { const p = uno(det, mirar(img), 0, 1); ciego = p ? 0 : ciego + 1; return p ? [calmar(p, 'uno', as)] : []; }
  return [det, det2].map((d, i) => { const w = Math.round(img.width * (corto[i]-- > 0 ? .46 : PARTE)), c = mitad[i], x = i ? img.width - w : 0; if (c.width !== w || c.height !== img.height) { c.width = w; c.height = img.height; } c.getContext('2d', { alpha: false }).drawImage(img, x, 0, w, img.height, 0, 0, w, img.height); const p = uno(d, c, x / img.width, w / img.width), m = p && (p[23][0] + p[24][0]) / 2; if (p && (i ? m > .47 : m < .53)) return calmar(p, i, as); if (p) corto[i] = 12; return null; }).filter(Boolean);
}
/** ¿Se ve el cuerpo entero? Devuelve { ok, falta, lejos } */
export function completo(p) {
  if (!p) return { ok: false, falta: 'nadie' };
  const ve = i => p[i][2] > .5 && p[i][0] > .005 && p[i][0] < .995 && p[i][1] > .005 && p[i][1] < .995, alguno = L => L.some(ve), dentro = i => p[i][0] > -.01 && p[i][0] < 1.01 && p[i][1] > -.01 && p[i][1] < 1.01;
  const falta = !alguno([0, 2, 5, 7, 8]) ? 'cabeza' : !(alguno([27, 31]) && alguno([28, 32])) && !(ve(27) && ve(28)) ? 'pies' : !(alguno([25, 26]) && alguno([23, 24]) && alguno([11, 12])) ? 'cuerpo' : !(dentro(15) && dentro(16)) ? 'manos' : '';
  const alto = Math.max(p[27][1], p[28][1]) - p[0][1]; return { ok: !falta, falta, lejos: !falta && alto < .34 };
}
export const FALTA = { nadie: ['No te veo', 'no se ve a nadie'], cabeza: ['Falta tu cabeza', 'no se ve la cabeza'], pies: ['Faltan tus pies', 'no se ven los pies'], cuerpo: ['No te veo entero', 'el cuerpo está tapado o cortado'], otra: ['Hay más gente', 'aparece otra persona'], manos: ['Tus manos se salen', 'las manos se salen del cuadro'] };
