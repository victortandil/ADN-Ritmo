// Calcula el tempo de una canción a partir de sus golpes. El estilo elegido desempata entre un tempo y su doble o su mitad.
const FE = 200; // muestras por segundo de la envolvente
function envolvente(x, sr, porBanda) { // cuánto sube la energía en cuatro bandas
  const h = sr / FE, n = Math.floor(x.length / h), o = new Float32Array(n), B = porBanda && [0, 1, 2, 3].map(() => new Float32Array(n)), ks = [150, 600, 2500].map(f => 1 - Math.exp(-2 * Math.PI * f / sr)), y = [0, 0, 0], ant = [0, 0, 0, 0]; let i = 0;
  for (let k = 0; k < n; k++) { const fin = Math.floor((k + 1) * h), e = [0, 0, 0, 0], d = fin - i || 1; for (; i < fin; i++) { const v = x[i]; for (let b = 0; b < 3; b++) y[b] += ks[b] * (v - y[b]); e[0] += y[0] * y[0]; e[1] += (y[1] - y[0]) ** 2; e[2] += (y[2] - y[1]) ** 2; e[3] += (v - y[2]) ** 2; } for (let b = 0; b < 4; b++) { const l = Math.log(1 + 3000 * e[b] / d), s = l - ant[b]; if (s > 0) { o[k] += s * (b ? 1 : 1.4); if (B) B[b][k] = s; } ant[b] = ant[b] * .6 + l * .4; } }
  if (B) return B; const r = 40, m = new Float32Array(n); let s = 0; for (let k = 0; k < n + r; k++) { if (k < n) s += o[k]; if (k - 2 * r - 1 >= 0) s -= o[k - 2 * r - 1]; const c = k - r; if (c >= 0 && c < n) m[c] = Math.max(0, o[c] - s / (2 * r + 1)); } return m;
}
/** x: audio mono. base: tempo típico del estilo. Devuelve { bpm, seguro (0 a 1), fase en segundos }. */
export function tempo(x, sr, base = 110) {
  const e = envolvente(x, sr), n = e.length; if (n < FE * 6) return { bpm: null, seguro: 0, fase: 0 }; let m = 0; for (const v of e) m += v; m /= n; const z = e.map(v => v - m);
  const L = Math.min(n - 1, Math.ceil(FE * 60 / 40 * 4) + 4), ac = new Float32Array(L + 1); for (let l = 0; l <= L; l++) { let s = 0; for (let i = 0; i + l < n; i++) s += z[i] * z[i + l]; ac[l] = s / (n - l); }
  const en = l => { const i = Math.floor(l), f = l - i; return i + 1 > L ? 0 : ac[i] * (1 - f) + ac[i + 1] * f; }, C = [];
  for (let b = 45; b <= 210; b += .25) { const p = FE * 60 / b, s = (en(p) + en(2 * p) * 1.1 + en(4 * p) * 1.3 + .5 * en(p / 2)) / 3.9 / (ac[0] || 1), d = Math.log2(b / base); C.push({ b, s, v: Math.max(0, s) * Math.exp(-d * d / (2 * .22 * .22)) }); }
  let g = C[0]; for (const c of C) if (c.v > g.v) g = c; const a = C.filter(c => Math.abs(c.b - g.b) <= 2), max = Math.max(...a.map(c => c.s)); g = a.find(c => c.s === max);
  // afinado fino con todo el largo, mirando dónde caen los golpes
  const pot = b => { let c = 0, s = 0; const w = 2 * Math.PI * b / 60 / FE; for (let i = 0; i < n; i++) { c += z[i] * Math.cos(w * i); s += z[i] * Math.sin(w * i); } return [Math.hypot(c, s), Math.atan2(s, c)]; };
  let bpm = g.b, mejor = -1; for (let b = g.b * .985; b <= g.b * 1.015; b += .02) { const p = pot(b)[0] + pot(b * 2)[0] * .7; if (p > mejor) { mejor = p; bpm = b; } }
  return { bpm: Math.round(bpm * 100) / 100, seguro: Math.max(0, Math.min(1, max * 2.2)), fase: fase(e, bpm) };
}
function fase(e, bpm) { const p = FE * 60 / bpm; let mejor = -1, r = 0; for (let f = 0; f < p; f++) { let s = 0; for (let t = f; t < e.length - 2; t += p) { const i = Math.round(t); s += e[i] + .6 * (e[i + 1] + (e[i - 1] || 0)); } if (s > mejor) { mejor = s; r = f; } } return r / FE; }
/** El tramo de `seg` segundos con más energía, sin quedarse con la introducción. */
export function mejorParte(x, sr, seg) { const n = Math.floor(x.length / sr), e = new Float32Array(n); for (let k = 0; k < n; k++) { let s = 0; for (let i = k * sr; i < (k + 1) * sr; i += 4) s += x[i] * x[i]; e[k] = Math.sqrt(s / (sr / 4)); } const w = Math.ceil(seg); if (n <= w + 1) return 0; let s = 0; for (let k = 0; k < w; k++) s += e[k]; let m = s, r = 0; const V = [s]; for (let k = 1; k + w <= n; k++) { s += e[k + w - 1] - e[k - 1]; V.push(s); if (s > m) m = s; } r = V.findIndex(v => v >= m * .93); return Math.max(0, r); } // el primero que ya suena con casi toda la fuerza

/** El dibujo rítmico: en qué parte del compás caen los golpes graves, medios y agudos. */
export function dibujo(x, sr, bpm, fase) { const B = envolvente(x, sr, true), p = FE * 60 / bpm / 4; return B.map(e => { const o = new Float32Array(16), c = new Float32Array(16); for (let i = 0; i < e.length; i++) { const k = ((Math.round((i - fase * FE) / p) % 16) + 16) % 16; o[k] += e[i]; c[k]++; } let m = 0; for (let k = 0; k < 16; k++) { o[k] /= c[k] || 1; m += o[k] / 16; } for (let k = 0; k < 16; k++) o[k] -= m; return o; }); }
/** Parecido entre dos dibujos, probando dónde empieza el compás. */
export function parecido(a, b) { let mejor = 0; const na = a.map(v => Math.hypot(...v)), nb = b.map(v => Math.hypot(...v)); for (let r = 0; r < 16; r++) { let s = 0; for (let k = 0; k < a.length; k++) { let c = 0; for (let i = 0; i < 16; i++) c += a[k][i] * b[k][(i + r) % 16]; s += c / (na[k] * nb[k] || 1); } mejor = Math.max(mejor, s / a.length); } return mejor; }
