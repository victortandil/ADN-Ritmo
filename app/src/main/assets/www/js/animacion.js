// Convierte una toma en una animación de esqueleto (un clip por hueso) y la exporta en GLB, lista para three.js, Blender, Unity o Godot.
import { TomaManos } from './dedos.js';
import { AnimationClip, AnimationMixer, QuaternionKeyframeTrack, VectorKeyframeTrack, GLTFExporter, Quaternion, Vector3 } from '../lib/tres.js';
export { Personaje } from './bailarin3d.js';
export const FPS = 30; const respiro = () => new Promise(r => setTimeout(r));
/** Suaviza en el tiempo sin atrasar: cada valor se promedia con los de antes y los de después. */
function suavizar(L, sigma) { const R = Math.ceil(sigma * 2.5), K = Array.from({ length: 2 * R + 1 }, (_, i) => Math.exp(-((i - R) ** 2) / 2 / sigma / sigma)), N = L.length; return L.map((p, i) => p.map((q, j) => { let s = 0, o = [0, 0, 0, 0]; for (let k = -R; k <= R; k++) { const v = L[Math.max(0, Math.min(N - 1, i + k))][j], w = K[k + R]; s += w; for (let e = 0; e < 4; e++) o[e] += w * v[e]; } return o.map(x => x / s); })); }
const media = (L, sigma) => suavizar(L.map(x => [[x, 0, 0, 0]]), sigma).map(p => p[0][0]);
/** Qué tan distintas son dos posturas, por la posición de codos, manos, rodillas y pies. */
const distancia = (p, q) => { let s = 0; for (const i of [13, 14, 15, 16, 25, 26, 27, 28]) for (const e of [0, 1]) s += ((p[i][e] - p[23][e]) - (q[i][e] - q[23][e])) ** 2; return s; };
/**
 * P: Personaje. f: Fantasma con la toma. a y b: principio y fin en segundos.
 * bucle: el final empalma con el principio. lugar: sin desplazarse. suave: quita el temblor del detector.
 */
export async function hornear(P, f, { a, b, bucle, lugar, suave, nombre, manos, dedos }, sigue = () => true, avance = () => { }) {
  const t0 = f.F[0].t, t1 = f.F[f.F.length - 1].t, mezcla = bucle ? Math.min(12, Math.floor((b - a) * FPS / 3)) : 0, pre = Math.min(20, Math.floor((a - t0) * FPS)), extra = bucle ? Math.min(12, Math.floor((t1 - b) * FPS)) : 0, n = Math.max(2, Math.round((b - a) * FPS)); let L = [];
  for (let i = -pre; i <= n + extra; i++) L.push(f.pose(a + i / FPS).map(v => [v[0], v[1], v[2], v[3] === undefined || !f.hondo ? 0 : v[3]])); if (suave) L = suavizar(L, 1.4);
  let fin = n; if (bucle) { let m = 1e9; for (let i = Math.max(mezcla + 2, n - 12); i <= n + extra; i++) { const d = distancia(L[pre], L[pre + i]) + distancia(L[pre + 1], L[Math.min(L.length - 1, pre + i + 1)]) + .0004 * (i - n) ** 2; if (d < m) { m = d; fin = i; } } } // el corte se corre hasta medio segundo para caer donde la postura más se parece a la inicial
  const N = pre + fin + 1, huesos = P.q0.map(([h]) => h), Q = huesos.map(() => new Float32Array(N * 4)), C = [], esc = P.tor + P.lado[0].mu + P.lado[0].pi, bajo = L.map(p => Math.max(p[27][1], p[28][1])), piso = media(bajo.map((_, i) => Math.max(...bajo.slice(Math.max(0, i - 16), i + 17))), 5), x = L.map(p => (p[23][0] + p[24][0]) / 2), xl = media(x, 14), v = new Vector3(), con = f.hondo;
  const pose = i => con ? L[i] : L[i].map(q => [q[0], q[1], q[2]]); P.olvidar(); P.o.updateMatrixWorld(true); const TM = manos && dedos !== false ? new TomaManos(manos, suave) : null, conManos = i => { if (TM) P.manos = TM.en(a + (i - pre) / FPS); }; conManos(0); for (let r = 0; r < 24; r++) P.posar(pose(0), 1); let reloj = performance.now();
  for (let i = 0; i < N; i++) {
    conManos(i); const base = P.posar(pose(i), 1), salto = Math.max(0, piso[i] - bajo[i] - .035) * esc; P.b.cadera.getWorldPosition(v); v.x = (lugar ? (x[i] - xl[i]) : x[i] - x[pre]) * esc; v.y += P.piso - base + Math.min(.6, salto); P.b.cadera.parent.worldToLocal(v); C.push([v.x, v.y, v.z]);
    huesos.forEach((h, j) => { const q = h.quaternion, o = Q[j], k = i * 4, s = i && o[k - 4] * q.x + o[k - 3] * q.y + o[k - 2] * q.z + o[k - 1] * q.w < 0 ? -1 : 1; o[k] = q.x * s; o[k + 1] = q.y * s; o[k + 2] = q.z * s; o[k + 3] = q.w * s; });
    if (performance.now() - reloj > 24) { avance(i / N); await respiro(); if (!sigue()) return null; reloj = performance.now(); }
  }
  const qa = new Quaternion(), qb = new Quaternion(), M = fin + 1, T = Float32Array.from({ length: M }, (_, i) => i / FPS), pistas = [];
  /** Los últimos cuadros se van transformando en los que venían antes del principio: así el salto al volver a empezar no se nota. */
  const peso = i => { const k = mezcla ? (i - (fin - mezcla)) / mezcla : 0; return k > 0 ? k * k * (3 - 2 * k) : 0; }, antes = i => Math.max(0, pre + i - fin);
  huesos.forEach((h, j) => { const o = new Float32Array(M * 4), r = P.reposo.get(h); let mueve = 0; for (let i = 0; i < M; i++) { qa.fromArray(Q[j], (pre + i) * 4); const w = peso(i); if (w) qa.slerp(qb.fromArray(Q[j], antes(i) * 4), w); if (i) { const d = o[i * 4 - 4] * qa.x + o[i * 4 - 3] * qa.y + o[i * 4 - 2] * qa.z + o[i * 4 - 1] * qa.w; if (d < 0) qa.set(-qa.x, -qa.y, -qa.z, -qa.w); } qa.toArray(o, i * 4); mueve = Math.max(mueve, qa.angleTo(r)); } if (mueve > .002) pistas.push(new QuaternionKeyframeTrack(`${h.uuid}.quaternion`, T, o)); });
  const c = new Float32Array(M * 3); for (let i = 0; i < M; i++) { const w = peso(i), u = C[pre + i], z = C[antes(i)]; for (let e = 0; e < 3; e++) c[i * 3 + e] = w && (lugar || e) ? u[e] + (z[e] - u[e]) * w : u[e]; } pistas.push(new VectorKeyframeTrack(`${P.b.cadera.uuid}.position`, T, c));
  descansar(P); return { clip: new AnimationClip(nombre || 'Animacion', fin / FPS, pistas), corte: fin / FPS };
}
/** Deja el esqueleto como vino. */
export function descansar(P) { for (const [h, q] of P.q0) h.quaternion.copy(q); P.b.cadera.position.copy(P.cad0); P.g.updateMatrixWorld(true); }
export class Reproductor {
  constructor(P, clip) { this.P = P; this.m = new AnimationMixer(P.o); this.dur = clip.duration; this.m.clipAction(clip).play(); }
  en(t) { this.m.setTime(((t % this.dur) + this.dur) % this.dur); }
  /** Cuánto se corrió de costado, en alturas del personaje. */
  get centro() { const v = new Vector3(); this.P.g.updateMatrixWorld(true); this.P.b.cadera.getWorldPosition(v); return v.x; }
  cerrar() { this.m.stopAllAction(); this.m.uncacheRoot(this.P.o); descansar(this.P); }
}
/** malla: con el personaje completo, o solo el esqueleto y el movimiento (mucho más liviano). */
export async function exportar(P, clip, malla) {
  descansar(P); const sacados = []; if (!malla) { P.o.traverse(x => { if (x.isMesh) sacados.push([x.parent, x]); }); for (const [p, x] of sacados) p.remove(x); }
  let b; try { b = await new GLTFExporter().parseAsync(P.o, { binary: true, animations: [clip], onlyVisible: false, maxTextureSize: 2048 }); } finally { for (const [p, x] of sacados) p.add(x); }
  return new Blob([nombres(b)], { type: 'model/gltf-binary' });
}
/** three.js les saca los dos puntos a los nombres (mixamorig:Hips): se reponen, para que coincidan con el modelo original en cualquier programa. */
function nombres(b) {
  const d = new DataView(b), n = d.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, n))); const cuantos = {}; for (const x of j.nodes || []) { const k = x.extras && x.extras.name; cuantos[k] = (cuantos[k] || 0) + 1; } for (const s of j.skins || []) delete s.skeleton; // es optativo, y el que pone three.js no siempre es válido
  for (const x of j.nodes || []) if (x.extras && x.extras.name) { if (cuantos[x.extras.name] === 1) x.name = x.extras.name; // si el nombre está repetido queda el que le puso three.js, que es el que va a buscar el juego
    delete x.extras.name; if (!Object.keys(x.extras).length) delete x.extras; } j.asset.generator = 'ADN Ritmo, con three.js';
  let t = new TextEncoder().encode(JSON.stringify(j)); const rel = (4 - t.length % 4) % 4, resto = new Uint8Array(b, 20 + n), o = new Uint8Array(20 + t.length + rel + resto.length), v = new DataView(o.buffer); o.fill(32, 20 + t.length, 20 + t.length + rel); o.set(t, 20); o.set(resto, 20 + t.length + rel); v.setUint32(0, 0x46546C67, true); v.setUint32(4, 2, true); v.setUint32(8, o.length, true); v.setUint32(12, t.length + rel, true); v.setUint32(16, 0x4E4F534A, true); return o;
}
