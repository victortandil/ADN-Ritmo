// Del esqueleto a los rasgos. Nada de esto es un puntaje: cada rasgo es una posición entre dos formas de moverse.
export const PARTES = ['cadera', 'torso', 'piernaI', 'piernaD', 'brazoI', 'brazoD', 'cabeza'];
export const NOMBRE = { cadera: 'la cadera', torso: 'el torso', piernaI: 'la pierna izquierda', piernaD: 'la pierna derecha', brazoI: 'el brazo izquierdo', brazoD: 'el brazo derecho', cabeza: 'la cabeza' };
export const RASGOS = [
  { k: 'E', id: 'energia', a: 'Suave', b: 'Intenso', d: 'Qué tan rápido se mueve tu cuerpo en promedio' },
  { k: 'A', id: 'amplitud', a: 'Compacto', b: 'Expansivo', d: 'Cuánto espacio ocupan tus brazos y piernas' },
  { k: 'F', id: 'fluidez', a: 'Cortado', b: 'Fluido', d: 'Si tus movimientos frenan de golpe o se encadenan' },
  { k: 'R', id: 'rebote', a: 'De lado a lado', b: 'De arriba abajo', d: 'Hacia dónde se balancea tu cuerpo' },
  { k: 'S', id: 'simetria', a: 'Cada lado aparte', b: 'Los dos lados juntos', d: 'Si izquierda y derecha se activan a la vez' },
  { k: 'P', id: 'pulso', a: 'Libre', b: 'Pegado al pulso', d: 'Cuánto se repite tu movimiento al tempo de la música' },
  { k: 'V', id: 'variedad', a: 'Repite', b: 'Cambia siempre', d: 'Cuánto cambian tus pasos de un compás a otro' },
];
const FS = 30, BINS = 240, J = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const media = a => { let s = 0; for (const v of a) s += v; return s / (a.length || 1); }, mediana = a => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1] || 0; }, lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const escala = (v, a, b) => lim((v - a) / (b - a)), desvio = a => { const m = media(a); return Math.sqrt(media(a.map(v => (v - m) ** 2))); };
function suave(a, s, circ = false) { const r = Math.ceil(s * 3), w = []; for (let i = -r; i <= r; i++) w.push(Math.exp(-i * i / (2 * s * s))); const n = a.length, o = new Float32Array(n); for (let i = 0; i < n; i++) { let y = 0, t = 0; for (let k = -r; k <= r; k++) { let j = i + k; if (circ) j = (j % n + n) % n; else if (j < 0 || j >= n) continue; y += a[j] * w[k + r]; t += w[k + r]; } o[i] = y / t; } return o; }
const corr = (a, b) => { const n = Math.min(a.length, b.length), ma = media(a), mb = media(b); let s = 0, x = 0, y = 0; for (let i = 0; i < n; i++) { s += (a[i] - ma) * (b[i] - mb); x += (a[i] - ma) ** 2; y += (b[i] - mb) ** 2; } return s / Math.sqrt(x * y || 1); };

/** Con más gente en la imagen el detector puede pasar de una persona a otra: se sigue a la que más tiempo aparece y el resto no cuenta. */
function unaPersona(cuadros, asp) {
  const H = []; for (const c of cuadros) { if (!c.ok) continue; const p = c.p, x = (p[23][0] + p[24][0]) / 2 * asp, y = (p[23][1] + p[24][1]) / 2, S = Math.max(.08, Math.hypot((p[11][0] + p[12][0] - p[27][0] - p[28][0]) / 2 * asp, (p[11][1] + p[12][1] - p[27][1] - p[28][1]) / 2)); let mejor = null, m = 1e9; for (const h of H) { const dt = c.t - h.t, d = Math.hypot(x - h.x, y - h.y) / S; if (d < .4 + Math.min(.8, dt * 1.6) && Math.abs(Math.log(S / h.S)) < .5 && d < m) { m = d; mejor = h; } } if (!mejor) H.push(mejor = { n: [] }); Object.assign(mejor, { t: c.t, x, y, S }); mejor.n.push(c); }
  if (H.length < 2) return; H.sort((a, b) => b.n.length - a.n.length); for (const h of H.slice(1)) for (const c of h.n) { c.ok = false; c.falta = 'otra'; }
}
/** cuadros: [{t, p, ok}] con t en segundos; aspecto = ancho/alto; tramos: [{id, t0, t1, bpm}] */
export function analizar(cuadros, aspecto, tramos) {
  unaPersona(cuadros, aspecto);
  const buenos = cuadros.filter(c => c.ok), quejas = {}; cuadros.forEach(c => { if (!c.ok) quejas[c.falta] = (quejas[c.falta] || 0) + 1; });
  const cobertura = buenos.length / (cuadros.length || 1), falta = Object.keys(quejas).sort((a, b) => quejas[b] - quejas[a])[0] || '';
  const total = tramos.reduce((s, r) => s + r.t1 - r.t0, 0); if (cobertura >= .6 && buenos.length < 30) return { error: 'pocos', cobertura }; if (cobertura < .6 || total < 4) return { error: 'cuerpo', cobertura, falta, parte: falta ? quejas[falta] / cuadros.length : 0 };
  const S = mediana(buenos.map(({ p }) => Math.hypot(((p[11][0] + p[12][0]) - (p[27][0] + p[28][0])) / 2 * aspecto, ((p[11][1] + p[12][1]) - (p[27][1] + p[28][1])) / 2))) || .5; // de hombros a tobillos
  const R = tramos.map(tr => tramo(buenos.filter(c => c.t >= tr.t0 && c.t <= tr.t1), tr, aspecto, S)).filter(Boolean); if (!R.length) return { error: 'cuerpo', cobertura, falta, parte: 0 };
  const T = R.reduce((s, r) => s + r.seg, 0), rasgos = {}; for (const r of RASGOS) { const L = R.filter(x => x.rasgos[r.id] != null); rasgos[r.id] = L.length ? L.reduce((s, x) => s + x.rasgos[r.id] * x.seg, 0) / L.reduce((s, x) => s + x.seg, 0) : null; }
  const cuerpo = {}; for (const k of PARTES) cuerpo[k] = R.reduce((s, x) => s + x.vel[k] * x.seg, 0) / T; const q = Object.values(cuerpo).reduce((a, b) => a + b, 0) || 1; for (const k of PARTES) cuerpo[k] /= q;
  if (rasgos.energia === 0 && R.every(r => r.quieto)) return { error: 'quieto', cobertura };
  return { rasgos, cuerpo, tramos: R.map(r => ({ id: r.id, seg: r.seg, rasgos: r.rasgos })), curvas: curvas(R), cobertura, codigo: RASGOS.map(r => r.k + (rasgos[r.id] == null ? '-' : Math.min(9, Math.floor(rasgos[r.id] * 10)))).join(' ') };
}
function tramo(C, tr, asp, S) {
  const seg = tr.t1 - tr.t0, n = Math.floor(seg * FS); if (C.length < 20 || n < 30) return null;
  // se pasa todo a 30 cuadros por segundo, en unidades del propio cuerpo: no importa la distancia a la cámara
  const s = {}; for (const j of J) { s[j] = [new Float32Array(n), new Float32Array(n)]; } const hueco = new Uint8Array(n);
  for (let i = 0, k = 0; i < n; i++) { const t = tr.t0 + i / FS; while (k < C.length - 2 && C[k + 1].t < t) k++; const a = C[k], b = C[Math.min(C.length - 1, k + 1)], d = b.t - a.t, f = d > 0 ? lim((t - a.t) / d) : 0; hueco[i] = d > .35 || t < a.t - .35 || t > b.t + .35 ? 1 : 0; for (const j of J) for (const e of [0, 1]) s[j][e][i] = (a.p[j][e] * (1 - f) + b.p[j][e] * f) * (e ? 1 : asp) / S; }
  for (const j of J) for (const e of [0, 1]) s[j][e] = suave(s[j][e], 1.3);
  const med = (a, b) => [0, 1].map(e => s[a][e].map((v, i) => (v + s[b][e][i]) / 2)), rel = (a, b) => [0, 1].map(e => a[e].map((v, i) => v - b[e][i])), cad = med(23, 24), hom = med(11, 12), tob = med(27, 28);
  const vel = q => { const o = new Float32Array(n); for (let i = 1; i < n - 1; i++) o[i] = hueco[i - 1] || hueco[i] || hueco[i + 1] ? 0 : Math.min(8, Math.hypot(q[0][i + 1] - q[0][i - 1], q[1][i + 1] - q[1][i - 1]) * FS / 2); return o; }, prom = (...L) => L[0].map((_, i) => L.reduce((a, x) => a + x[i], 0) / L.length);
  const V = { cadera: vel(rel(cad, tob)), torso: prom(vel(rel(hom, cad)), vel(rel(s[11], s[12]))), piernaI: prom(vel(rel(s[25], cad)), vel(rel(s[27], cad))), piernaD: prom(vel(rel(s[26], cad)), vel(rel(s[28], cad))), brazoI: prom(vel(rel(s[13], hom)), vel(rel(s[15], hom))), brazoD: prom(vel(rel(s[14], hom)), vel(rel(s[16], hom))), cabeza: vel(rel(s[0], hom)) };
  const E = prom(...PARTES.map(k => V[k])), ve = {}; { const g = vel(rel(s[0], med(7, 8))); V.cabeza = V.cabeza.map((v, i) => v + 1.5 * g[i]); } // girar la cabeza también es moverla, aunque casi no se desplace
  for (const k of PARTES) ve[k] = media(V[k]); const v = media(E);
  // amplitud: cuánto se alejan y cuánto recorren manos y pies
  const alcance = media([15, 16].map(j => { const q = rel(s[j], hom); return media(q[0].map((x, i) => Math.hypot(x, q[1][i] - .32))) + desvio(q[0]) + desvio(q[1]); })), paso = media([27, 28].map(j => desvio(s[j][0]) + desvio(s[j][1]))) + Math.abs(media(s[27][0].map((x, i) => Math.abs(x - s[28][0][i]))));
  // fluidez: cuánto cambia la velocidad en relación con la velocidad misma
  let ac = 0, vv = 0; for (const j of [15, 16, 27, 28]) { const q = rel(s[j], cad); for (let i = 2; i < n - 2; i++) { if (hueco[i]) continue; const f = e => [(q[e][i + 2] - q[e][i - 2]) * FS / 4, (q[e][i + 2] - 2 * q[e][i] + q[e][i - 2]) * FS * FS / 4]; const [vx, ax] = f(0), [vy, ay] = f(1); vv += vx * vx + vy * vy; ac += ax * ax + ay * ay; } }
  const frec = Math.sqrt(ac / (vv || 1)) / (2 * Math.PI);
  const base = suave(cad[0], FS * 1.2), baseY = suave(cad[1], FS * 1.2), dx = desvio(cad[0].map((x, i) => x - base[i])) + desvio(rel(hom, cad)[0]), dy = desvio(cad[1].map((x, i) => x - baseY[i])) + desvio(rel(hom, cad)[1]);
  const L = suave(prom(V.brazoI, V.piernaI), 3), D = suave(prom(V.brazoD, V.piernaD), 3);
  return { id: tr.id, seg, vel: ve, V, quieto: v < .015, rasgos: { energia: escala(Math.log(v + 1e-4), Math.log(.03), Math.log(1.3)), amplitud: escala(alcance * .7 + paso * .6, .22, 1.05), fluidez: 1 - escala(frec, .7, 3.4), rebote: escala(dy / (dx + dy || 1), .12, .72), simetria: escala(corr(L, D), -.25, .9), pulso: tr.bpm ? pulso(E, tr.bpm) : null, variedad: variedad(s, cad, tr.bpm || 110) } };
}
// qué parte del vaivén ocurre exactamente al tempo de la música (o a su mitad, su doble o cada dos pulsos)
function pulso(E, bpm) {
  const x = suave(E, 1.5), b = suave(E, FS * 1.5), y = Array.from(x, (v, i) => v - b[i]), n = y.length, f0 = bpm / 60, pot = f => { let a = 0, c = 0; for (let i = 0; i < n; i++) { const w = .5 - .5 * Math.cos(2 * Math.PI * i / n); a += y[i] * w * Math.cos(2 * Math.PI * f * i / FS); c += y[i] * w * Math.sin(2 * Math.PI * f * i / FS); } return a * a + c * c; };
  let tot = 0, al = 0; const df = FS / n, fs = [f0 / 4, f0 / 2, f0, f0 * 2].filter(f => f > .4 && f < 8); for (let f = .4; f < 8; f += df) { const p = pot(f); tot += p; if (fs.some(g => Math.abs(f - g) <= Math.max(df * 1.05, .035 * g))) al += p; }
  return escala(al / (tot || 1), .08, .75);
}
function variedad(s, cad, bpm) { // parecido de la postura consigo misma, de medio compás a dos compases después
  const F = [13, 14, 15, 16, 25, 26, 27, 28].flatMap(j => [0, 1].map(e => { const q = s[j][e].map((v, i) => v - cad[e][i]), m = media(q); return q.map(v => v - m); })), n = F[0].length, b = FS * 60 / bpm; let mejor = 0;
  for (let l = Math.round(b * 2); l <= Math.min(n * .5, b * 8 + 2); l++) { let a = 0, x = 0, y = 0; for (const q of F) for (let i = 0; i + l < n; i += 2) { a += q[i] * q[i + l]; x += q[i] ** 2; y += q[i + l] ** 2; } mejor = Math.max(mejor, a / Math.sqrt(x * y || 1)); } return 1 - escala(mejor, .15, .95);
}
// una vuelta al sello = todo el baile; cada parte del cuerpo es un grupo de surcos
function curvas(R) {
  const T = R.reduce((s, r) => s + r.seg, 0), o = {}; for (const k of PARTES) { const a = new Float32Array(BINS); let t0 = 0; const cs = R.map(r => { const c = { t0, r }; t0 += r.seg; return c; });
    for (let i = 0; i < BINS; i++) { const t = i / BINS * T, c = cs.findLast(q => q.t0 <= t), V = c.r.V[k], i0 = Math.floor((t - c.t0) * FS), i1 = Math.max(i0 + 1, Math.ceil((t - c.t0 + T / BINS) * FS)); let m = 0, n = 0; for (let j = i0; j < i1 && j < V.length; j++) { m += V[j]; n++; } a[i] = n ? m / n : 0; }
    const x = suave(a, 1.4, true), q = [...x].sort((u, v) => u - v)[Math.floor(BINS * .95)] || 1; o[k] = Array.from(x, v => +lim(v / q, 0, 1.15).toFixed(3)); }
  return o;
}
