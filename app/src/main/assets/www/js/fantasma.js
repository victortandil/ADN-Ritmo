// El baile de otro sello, puesto encima de quien baila ahora, con su tamaño y en su lugar.
import { muneco } from './cuerpo-dibujo.js';
const HUESOS = [[11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28], [23, 11], [24, 12]], PAR = [[1, 4], [2, 5], [3, 6], [7, 8], [9, 10], [11, 12], [13, 14], [15, 16], [17, 18], [19, 20], [21, 22], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32]];
const med = a => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1] || 0; };
const medida = (p, asp) => ({ x: (p[23][0] + p[24][0]) / 2 * asp, pie: Math.max(p[27][1], p[28][1]), S: Math.hypot((p[11][0] + p[12][0] - p[27][0] - p[28][0]) / 2 * asp, (p[11][1] + p[12][1] - p[27][1] - p[28][1]) / 2) });
/** Profundidad de una toma: 33 enteros por cuadro, en milésimas de cuerpo hacia la cámara, desde la cadera. null si el detector no la dio. */
export function profundidad(cuadros) {
  const T = med(cuadros.filter(c => c.ok && c.p && c.p.cuerpo).map(c => c.p.cuerpo)); if (!T) return null;
  const o = new Int16Array(cuadros.length * 33); cuadros.forEach((c, i) => { if (c.p) c.p.forEach((q, j) => { o[i * 33 + j] = Math.max(-2000, Math.min(2000, Math.round((q[3] || 0) / T * 1000))); }); }); return o;
}
export class Fantasma {
  /** s: sello guardado. espejo: si la cámara de ahora se ve como un espejo. */
  constructor(s, espejo) {
    this.s = s; const n = s.poses.length / 100, asp = s.w / s.al, vuelta = !!s.espejo !== !!espejo, hondo = this.hondo = !!s.prof && s.prof.length === n * 33, F = []; for (let i = 0; i < n; i++) { if (!s.poses[i * 100 + 69]) continue; const p = Array.from({ length: 33 }, (_, j) => [s.poses[i * 100 + 1 + j * 3], s.poses[i * 100 + 2 + j * 3], s.poses[i * 100 + 3 + j * 3], hondo ? s.prof[i * 33 + j] / 1000 : undefined]); if (vuelta) for (const q of p) q[0] = 1 - q[0]; F.push({ t: s.poses[i * 100], p }); }
    const M = F.map(f => medida(f.p, asp)), S = med(M.map(m => m.S)) || .5, x = med(M.map(m => m.x)), pie = med(M.map(m => m.pie)); this.F = F.map(f => ({ t: f.t, p: f.p.map(q => [(q[0] * asp - x) / S, (q[1] - pie) / S, q[2], q[3]]) })); if (hondo) this.enderezar(); // en cuerpos, con los pies en el origen
    this.peso = HUESOS.map(([a, b]) => { let c = 0, d = 0; for (const f of this.F) { const v = [f.p[b][0] - f.p[a][0], f.p[b][1] - f.p[a][1]], l = Math.hypot(...v) || 1; c += v[0] / l; d += v[1] / l; } return .06 + 1 - Math.hypot(c, d) / (this.F.length || 1); }); // pesa más lo que el fantasma más mueve
    this.refs = []; this.m = null; this.marcas = [];
  }
  /** El teléfono suele estar en el piso, mirando para arriba, y entonces todos parecen inclinados. En promedio una persona está derecha: con eso se descuenta. */
  enderezar() { const P = this.F.map(({ p }) => { const y = (p[27][1] + p[28][1] - p[11][1] - p[12][1]) / 2; return y > .5 ? ((p[11][3] + p[12][3] - p[27][3] - p[28][3]) / 2) / y : 0; }), m = Math.max(-.7, Math.min(.7, med(P))); for (const f of this.F) { const y0 = (f.p[23][1] + f.p[24][1]) / 2; for (const q of f.p) q[3] += (q[1] - y0) * m; } }
  pose(t) { const F = this.F; if (!F.length) return null; let a = 0, b = F.length - 1; while (a < b) { const m = (a + b + 1) >> 1; F[m].t <= t ? a = m : b = m - 1; } const u = F[a], v = F[Math.min(F.length - 1, a + 1)], d = v.t - u.t, k = d > 0 && d < .4 ? Math.min(1, Math.max(0, (t - u.t) / d)) : 0; return u.p.map((q, i) => [q[0] + (v.p[i][0] - q[0]) * k, q[1] + (v.p[i][1] - q[1]) * k, q[2], q[3] + (v.p[i][3] - q[3]) * k]); }
  /** Se acomoda a la persona mientras se está encuadrando. */
  acomodar(p, asp) { this.refs.push(medida(p, asp)); if (this.refs.length > 25) this.refs.shift(); this.m = { x: med(this.refs.map(r => r.x)), pie: med(this.refs.map(r => r.pie)), S: med(this.refs.map(r => r.S)) }; }
  dibujar(g, w, h, t, alfa = .78) { if (!this.m) return; const asp = w / h, m = this.m, a = q => q && q.map(v => [(v[0] * m.S + m.x) / asp, v[1] * m.S + m.pie, v[2]]), e = []; for (let k = 9; k >= 0; k--) e.push(a(this.pose(Math.max(0, t - k * .035)))); const c = this.c || (this.c = document.createElement('canvas')); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const x = c.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h); muneco(x, e[9], w, h, t > 0 ? e : []); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(214,236,255,.34)'; x.fillRect(0, 0, w, h); g.save(); g.globalAlpha = alfa; g.shadowColor = '#bfe6ff'; g.shadowBlur = h * .012; g.drawImage(c, 0, 0); g.restore(); }
  /** 0 a 1. Compara la postura y también que haya movimiento: quedarse quieto casi no suma. Se acepta que quien copia llegue hasta medio segundo después. */
  comparar(p, asp, t, vel = 1) { // vel: a media velocidad, medio segundo de demora es la mitad de canción
    if (this.hist && this.hist.length && t < this.hist[this.hist.length - 1].t) this.hist = [];
    const ang = (q, k) => HUESOS.map(([a, b]) => Math.atan2(q[b][1] - q[a][1], (q[b][0] - q[a][0]) * k)), dif = (a, b) => { const d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; }, v = ang(p, asp); let mejor = 0, atraso = 0;
    for (let r = 0; r <= .5; r += .1) { const po = this.pose(Math.max(0, t - r * vel)), q = ang(po, 1); let s = 0, k = 0; q.forEach((x, i) => { s += this.peso[i] * Math.max(0, 1 - dif(x, v[i]) / 1.2); k += this.peso[i]; }); if (s / k > mejor + .004) { mejor = s / k; atraso = r * vel; this.mejorPose = po; this.difs = q.map((x, i) => dif(x, v[i])); } }
    this.hist = (this.hist || []).filter(x => t - x.t < 1); this.hist.push({ t, v }); const viaje = L => { let s = 0; for (let n = 1; n < L.length; n++) L[n].forEach((x, i) => { const d = dif(x, L[n - 1][i]); if (d > .05) s += d * this.peso[i]; }); return s; }, H = []; let u = -1; for (const x of this.hist) if (x.t - u > .14) { H.push(x); u = x.t; }
    const mio = viaje(H.map(x => x.v)), suyo = viaje(H.map(x => ang(this.pose(Math.max(0, x.t - atraso)), 1))), mov = this.mov = suyo < .12 ? 1 : Math.min(1, mio / (suyo * .6)), x = Math.min(1, Math.max(0, (mejor - .55) / .38)) * (.15 + .85 * mov); this.marcas.push(x); return x;
  }
  get ultimo() { const L = this.marcas.slice(-14); return L.length ? L.reduce((a, b) => a + b, 0) / L.length : 0; }
  get total() { return this.marcas.length ? this.marcas.reduce((a, b) => a + b, 0) / this.marcas.length : null; }
}

/** Acomoda cada postura de la cámara para que un personaje la copie en el momento. */
export class Vivo {
  constructor(espejo) { this.espejo = espejo; this.L = []; }
  /** p: lo que da detectar(). Devuelve los puntos para Personaje.dibujar, o null si todavía no hay con qué. */
  poner(p, asp) {
    const q = this.espejo ? p.map(v => [1 - v[0], v[1], v[2], v[3]]) : p, m = medida(q, asp); if (!(m.S > .08)) return null; const T = p.cuerpo || 0, y = (q[27][1] + q[28][1] - q[11][1] - q[12][1]) / 2 / m.S;
    this.L.push({ ...m, T, inc: T && y > .5 ? ((q[11][3] + q[12][3] - q[27][3] - q[28][3]) / 2 / T) / y : 0 }); if (this.L.length > 90) this.L.shift(); const L = this.L, S = med(L.map(a => a.S)), pie = med(L.map(a => a.pie)), x = med(L.map(a => a.x)), t = med(L.map(a => a.T)), k = Math.max(-.7, Math.min(.7, med(L.map(a => a.inc)))), y0 = (q[23][1] + q[24][1]) / 2, K = .415;
    return q.map(v => [.5 + Math.max(-1.2, Math.min(1.2, (v[0] * asp - x) / S)) * K, .87 + (v[1] - pie) / S * K, Math.max(.35, v[2]), t ? (v[3] / t + (v[1] - y0) / S * k) * K : undefined]);
  }
}
