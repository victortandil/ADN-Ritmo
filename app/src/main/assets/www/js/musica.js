// Bases originales, sintetizadas acá mismo: no hay grabaciones de nadie y el tempo es exacto, así se puede medir el pulso.
import { ritmo } from './ritmos.js';
export const SR = 44100;
const TAU = Math.PI * 2, hz = m => 440 * 2 ** ((m - 69) / 12);
function rnd(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// ---------- filtros ----------
function biquad(x, type, f, q = .7) {
  const w = TAU * Math.min(f, SR * .45) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q); let b0, b1, b2; const a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  if (type === 'lp') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; } else if (type === 'hp') { b0 = b2 = (1 + c) / 2; b1 = -(1 + c); } else { b0 = al; b1 = 0; b2 = -al; }
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } return x;
}
const buf = (s, f) => { const n = Math.floor(s * SR), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = f(i / SR, i); return o; };
const ruido = (s, seed = 1) => { const r = rnd(seed); return buf(s, () => r() * 2 - 1); };
const env = (x, f) => { for (let i = 0; i < x.length; i++) x[i] *= f(i / SR); return x; };
const suma = (a, b, g = 1) => { const o = new Float32Array(Math.max(a.length, b.length)); o.set(a); for (let i = 0; i < b.length; i++) o[i] += b[i] * g; return o; };
const pico = (x, p = 1) => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); if (m) for (let i = 0; i < x.length; i++) x[i] *= p / m; return x; };
// ---------- percusión ----------
const bombo = (f0, f1, dec, punch = 28) => { let ph = 0; return pico(buf(dec * 3, t => { ph += TAU * (f1 + (f0 - f1) * Math.exp(-t * punch)) / SR; return Math.tanh(Math.sin(ph) * 1.6) * Math.exp(-t / dec) + (t < .004 ? .3 * (1 - t / .004) : 0); })); };
const parche = (f, dec, slap = .2, seed = 3) => { let ph = 0; const tono = buf(dec * 4, t => { ph += TAU * f * (1 + .25 * Math.exp(-t * 60)) / SR; return (Math.sin(ph) + .35 * Math.sin(ph * 1.59) * Math.exp(-t * 30)) * Math.exp(-t / dec); }); return pico(suma(tono, env(biquad(ruido(.04, seed), 'bp', 2600, .8), t => Math.exp(-t / .006)), slap * 6)); };
const raspa = (dur, dientes, f, seed) => pico(env(biquad(biquad(ruido(dur, seed), 'bp', f, 1.1), 'hp', 2500), t => (.35 + .65 * Math.max(0, Math.sin(TAU * dientes * t / dur)) ** 2) * Math.min(1, t / .008) * (1 - t / dur) ** .6));
const metal = (fs, dec, hp) => pico(biquad(buf(dec * 5, t => fs.reduce((a, f) => a + Math.sign(Math.sin(TAU * f * t)), 0) * Math.exp(-t / dec)), 'hp', hp));
let KIT;
const kit = () => KIT || (KIT = {
  bombo: bombo(150, 52, .11), bomboH: bombo(190, 50, .16, 36), bomboS: bombo(110, 58, .07, 22),
  caja: pico(suma(parche(190, .06, 0), env(biquad(ruido(.25, 5), 'hp', 1400), t => Math.exp(-t / .055)), .9)),
  cajaD: pico(suma(parche(270, .035, .2), env(biquad(ruido(.16, 6), 'bp', 2600, .6), t => Math.exp(-t / .032)), 1.6)),
  palma: pico(biquad(env(ruido(.3, 7), t => [0, .011, .023].reduce((a, d) => a + (t >= d ? Math.exp(-(t - d) / .006) * .7 : 0), 0) + (t > .03 ? Math.exp(-(t - .03) / .06) : 0)), 'bp', 1500, .9)),
  aro: pico(suma(buf(.08, t => Math.sin(TAU * 1750 * t) * Math.exp(-t / .009)), buf(.08, t => Math.sin(TAU * 480 * t) * Math.exp(-t / .015)), .7)),
  hh: pico(env(biquad(ruido(.09, 8), 'hp', 7500), t => Math.exp(-t / .014))), hho: pico(env(biquad(ruido(.4, 9), 'hp', 7000), t => Math.exp(-t / .1))),
  plato: pico(env(biquad(ruido(1.8, 10), 'hp', 4500), t => Math.exp(-t / .5))), shaker: pico(env(biquad(ruido(.09, 11), 'bp', 6500, .7), t => Math.min(1, t / .02) * Math.exp(-t / .03))),
  guiroL: raspa(.2, 13, 4200, 12), guiroC: raspa(.075, 4, 4800, 13), guiraL: raspa(.16, 16, 6500, 14), guiraC: raspa(.055, 3, 7200, 15),
  conga: parche(208, .13, .12), congaB: parche(158, .17, .1), congaS: pico(suma(parche(330, .03, .6), env(biquad(ruido(.08, 16), 'bp', 1900, 1), t => Math.exp(-t / .014)), 1.4)),
  bongo: parche(400, .06, .3), bongoB: parche(270, .09, .2), timbal: parche(300, .12, .35), cascara: pico(suma(metal([1210, 1830], .012, 900), parche(820, .012, .5), .6)),
  clave: buf(.1, t => Math.sin(TAU * 2450 * t) * Math.exp(-t / .018)), cencerro: metal([562, 845], .07, 500), cencerroG: metal([420, 632], .09, 350),
});
// ---------- instrumentos con nota ----------
const cacheN = new Map();
const nota = (inst, m, d) => { const k = inst + m + '_' + d.toFixed(3); if (!cacheN.has(k)) { if (cacheN.size > 900) cacheN.clear(); cacheN.set(k, INST[inst](hz(m), d, m)); } return cacheN.get(k); };
const adsr = (t, d, a, r, s = 1) => Math.min(1, t / a) * (t < d ? s + (1 - s) * Math.exp(-t * 6) : s * Math.exp(-(t - d) / r));
const sierra = (f, n, t, ph = 0) => { let y = 0; for (let k = 1; k <= n && k * f < 9000; k++) y += Math.sin(TAU * k * f * t + ph * k) / k; return y; };
const INST = {
  bajo: (f, d) => biquad(buf(d + .1, t => Math.tanh((Math.sin(TAU * f * t) + .5 * Math.sin(TAU * 2 * f * t) * Math.exp(-t * 5) + .25 * Math.sin(TAU * 3 * f * t) * Math.exp(-t * 9)) * 1.3) * adsr(t, d, .004, .03, .7)), 'lp', 1400),
  bajoF: (f, d) => biquad(buf(d + .06, t => Math.tanh(sierra(f, 14, t) * (.6 + 1.2 * Math.exp(-t * 18))) * adsr(t, d, .003, .02, .6)), 'lp', 1900),
  sub: (f, d) => { let ph = 0; return buf(d + .15, t => { ph += TAU * f * (1 + .8 * Math.exp(-t * 45)) / SR; return Math.tanh(Math.sin(ph) * 2.2) * .8 * adsr(t, d, .003, .06, .75); }); },
  piano: (f, d) => buf(d + .25, t => { let y = 0; for (let k = 1; k < 9 && k * f < 9000; k++) y += Math.sin(TAU * f * k * Math.sqrt(1 + .0004 * k * k) * t) * Math.exp(-t * (1.6 + k * 1.1)) / k ** 1.15; return y * .7 * Math.min(1, t / .002) * (t > d ? Math.exp(-(t - d) / .05) : 1); }),
  acordeon: (f, d) => biquad(buf(d + .06, t => (sierra(f, 12, t) + sierra(f * 1.006, 12, t, .4) + .5 * sierra(f * 2, 6, t)) * .3 * adsr(t, d, .022, .025, .85) * (1 + .08 * Math.sin(TAU * 5.6 * t))), 'lp', 3600),
  organo: (f, d) => buf(d + .04, t => (Math.sin(TAU * f * t) + .6 * Math.sin(TAU * 2 * f * t) + .35 * Math.sin(TAU * 3 * f * t) + .25 * Math.sin(TAU * 4 * f * t)) * .45 * adsr(t, d, .006, .015, .9)),
  guitarra: (f, d, m) => { const N = Math.max(2, Math.round(SR / f)), r = rnd(m * 77 + 1), l = new Float32Array(N); let p = 0; for (let i = 0; i < N; i++) { p = .55 * p + .45 * (r() * 2 - 1); l[i] = p; } let j = 0; const o = buf(d + .12, t => { const v = l[j], n = (j + 1) % N; l[j] = (.5 * v + .5 * l[n]) * .9965; j = n; return v * (t > d ? Math.exp(-(t - d) / .03) : 1); }); return pico(o, .9); },
  rasguido: (f, d) => biquad(buf(d + .03, t => sierra(f, 12, t) * Math.exp(-t * 14) * adsr(t, d, .002, .01, 1)), 'bp', 1900, .7),
  bronce: (f, d) => biquad(buf(d + .07, t => (sierra(f, 16, t) + sierra(f * 1.004, 16, t, .7)) * .35 * adsr(t, d, .02, .04, .8)), 'lp', 3000),
  colchon: (f, d) => biquad(buf(d + .5, t => (sierra(f, 8, t) + sierra(f * 1.007, 8, t, 1) + sierra(f * .994, 8, t, 2)) * .22 * adsr(t, d, .12, .25, .9)), 'lp', 1100),
  pluma: (f, d) => biquad(buf(d + .2, t => (sierra(f, 10, t) + .7 * sierra(f * 1.008, 10, t, .5)) * .4 * Math.exp(-t * 7) * Math.min(1, t / .003)), 'lp', 2600),
  distor: (f, d) => biquad(buf(d + .05, t => Math.tanh((sierra(f, 10, t) + sierra(f * 1.498, 8, t, .6) + .6 * sierra(f * 2.003, 6, t)) * 2.4) * .55 * adsr(t, d, .003, .025, .85)), 'lp', 3200),
  acido: (f, d) => biquad(buf(d + .04, t => Math.tanh(sierra(f, 18, t) * (.5 + 1.6 * Math.exp(-t * 16))) * adsr(t, d, .002, .02, .5)), 'lp', 2400, 3.5),
  cuerdas: (f, d) => biquad(buf(d + .14, t => (sierra(f, 9, t + .0006 * Math.sin(TAU * 5.4 * t)) + sierra(f * 1.005, 9, t, .8)) * .32 * adsr(t, d, .035, .08, .9)), 'lp', 3400),
  campana: (f, d) => buf(d + .5, t => (Math.sin(TAU * f * t + 1.8 * Math.exp(-t * 6) * Math.sin(TAU * f * 3.5 * t)) * Math.exp(-t * 3.2)) * .6 * Math.min(1, t / .002)),
};
// ---------- mezcla ----------
class Mesa {
  constructor(seg, seed) { this.n = Math.ceil((seg + 1.6) * SR); this.L = new Float32Array(this.n); this.R = new Float32Array(this.n); this.E = new Float32Array(this.n); this.r = rnd(seed); }
  pon(x, t, g = 1, pan = 0, eco = 0) { const i0 = Math.max(0, Math.round((t + (this.r() - .5) * .006) * SR)); g *= .92 + this.r() * .16; const l = g * Math.cos((pan + 1) * Math.PI / 4) * 1.41, r = g * Math.sin((pan + 1) * Math.PI / 4) * 1.41, m = Math.min(x.length, this.n - i0); for (let i = 0; i < m; i++) { const v = x[i], k = i0 + i; this.L[k] += v * l; this.R[k] += v * r; if (eco) this.E[k] += v * g * eco; } }
  fin(dur) {
    for (const [out, ds] of [[this.L, [1557, 1617, 1491, 1422]], [this.R, [1580, 1640, 1514, 1445]]]) { // reverberación corta de sala
      const w = new Float32Array(this.n); for (const d of ds) { const b = new Float32Array(d); let j = 0, lp = 0; for (let i = 0; i < this.n; i++) { const y = b[j]; lp = y * .7 + lp * .3; b[j] = this.E[i] + lp * .78; if (++j === d) j = 0; w[i] += y * .25; } }
      for (const d of [225, 556]) { const b = new Float32Array(d); let j = 0; for (let i = 0; i < this.n; i++) { const y = b[j], x = w[i]; b[j] = x + y * .5; if (++j === d) j = 0; w[i] = y - x; } }
      for (let i = 0; i < this.n; i++) out[i] += w[i] * .5;
    }
    biquad(this.L, 'hp', 38); biquad(this.R, 'hp', 38); const a = Math.floor(dur * SR); let s = 0;
    for (const x of [this.L, this.R]) { const me = biquad(Float32Array.from(x), 'hp', 150, .6), hi = biquad(Float32Array.from(x), 'hp', 3200, .6); for (let i = 0; i < this.n; i++) x[i] = x[i] * .3 + me[i] + Math.tanh((x[i] - me[i]) * 2.4) * .1 + hi[i] * .5; // menos graves y más brillo: el parlante del teléfono casi no reproduce lo que está abajo de 200 Hz
      const m = biquad(Float32Array.from(x), 'hp', 200); for (let i = 0; i < a; i++) s += m[i] ** 2; }
    const g = .17 / Math.sqrt(s / (2 * a) || 1); // mismo volumen para todos, medido en lo que se escucha
    const fin = Math.floor((dur + .05) * SR), cola = this.n - fin;
    for (let i = 0; i < this.n; i++) { const f = i < fin ? 1 : (1 - (i - fin) / cola) ** 2; this.L[i] = Math.tanh(this.L[i] * g * 1.1) * .95 * f; this.R[i] = Math.tanh(this.R[i] * g * 1.1) * .95 * f; }
    return [this.L, this.R];
  }
}
// ---------- acordes ----------
const AC = { M: [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], 9: [0, 4, 10, 14], m9: [0, 3, 10, 14] };
const NN = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
const ac = s => { const m = s.match(/^([A-G](?:#|b)?)(.*)$/); return { r: NN[m[1]], iv: AC[m[2] || 'M'] }; };
const enRango = (pc, lo) => lo + ((pc - lo) % 12 + 12) % 12; // la nota más cercana desde lo hacia arriba
const voz = (c, lo) => c.iv.map(i => enRango((c.r + i) % 12, lo)).sort((a, b) => a - b);
// patrón de 16 semicorcheas: x fuerte, o suave
const golpes = (s, f) => { const t = s.replace(/[ |]/g, ''); for (let i = 0; i < t.length; i++) if (t[i] !== '.') f(i, t[i] === 'x' ? 1 : .55, t[i]); };

const TEMAS = {
  cumbia(z) {
    const A = ['Am', 'Am', 'Dm', 'Dm', 'E7', 'E7', 'Am', 'Am'], mel = [[0, 2, 4], [6, 2, 2], [8, 2, 3], [10, 2, 2], [12, 4, 1]], mel2 = [[0, 3, 2], [4, 2, 1], [6, 2, 2], [8, 4, 0], [14, 2, 1]];
    z.compases((b, B) => { const c = ac(A[b % 8]), v = voz(c, 57), q = z.q;
      golpes('x...x...x...x...', (i, g) => z.p('bombo', B, i, .75 * g)); golpes('....x.......x...', i => z.p('cajaD', B, i, .28));
      golpes('x.oox.oox.oox.oo', (i, g, k) => z.p(k === 'x' ? 'guiroL' : 'guiroC', B, i, .3 * g + .06, .35)); golpes('..x...xx..x...xx', i => z.p('conga', B, i, .42, -.3, .1)); golpes('x.......x.......', i => z.p('congaB', B, i, .35, -.3, .1)); golpes('....x.......x...', i => z.p('congaS', B, i, .3, -.3, .1));
      if (b > 1) golpes('x...x...x...x...', i => z.p('cencerro', B, i, .11, .2));
      const r = enRango(c.r, 33); z.i('bajo', r, B, 0, q * 1.5, .62); z.i('bajo', r + 7 > 45 ? r - 5 : r + 7, B, 8, q * .8, .55); z.i('bajo', r + (c.iv[1]), B, 12, q * .8, .55);
      if (b > 0) golpes('..x...x...x...x.', i => v.forEach(m => z.i('organo', m, B, i, q * .22, .1, .25, .2)));
      if (b > 1) (b % 2 ? mel2 : mel).forEach(([s, d, k]) => { const e = [...v, v[0] + 12, v[1] + 12]; z.i('acordeon', e[k] + 12, B, s, d * q / 4 * .9, .2, -.15, .35); }); });
  },
  cuarteto(z) {
    const A = ['C', 'G7', 'G7', 'C', 'F', 'C', 'G7', 'C'];
    z.compases((b, B) => { const c = ac(A[b % 8]), v = voz(c, 60), q = z.q, r = enRango(c.r, 36);
      golpes('x...x...x...x...', i => z.p('bombo', B, i, .7)); golpes('..x...x...x...x.', i => z.p('cajaD', B, i, .3)); golpes('x.xox.xox.xox.xo', (i, g) => z.p('guiraC', B, i, .22 * g, .4)); golpes('....x.......x...', i => z.p('congaS', B, i, .26, -.35, .1)); golpes('......xx......xx', i => z.p('conga', B, i, .34, -.35, .1));
      [r, r + 7, r, r + 7].forEach((m, k) => z.i('bajo', m > 46 ? m - 12 : m, B, k * 4, q * .55, .66)); // el tunga-tunga
      golpes('..x...x...x...x.', i => v.forEach(m => z.i('piano', m, B, i, q * .3, .17, .1, .15)));
      if (b > 1) { const e = [...v, v[0] + 12, v[1] + 12], P = b % 2 ? [[0, 2, 3], [2, 2, 2], [4, 4, 1], [8, 2, 2], [10, 2, 3], [12, 4, 2]] : [[0, 4, 2], [4, 2, 3], [6, 2, 4], [8, 6, 3], [14, 2, 2]]; P.forEach(([s, d, k]) => z.i('acordeon', e[k] + 12, B, s, d * q / 4 * .85, .19, -.2, .3)); } });
  },
  reggaeton(z) {
    const A = ['Am', 'F', 'C', 'G'];
    z.compases((b, B) => { const c = ac(A[b % 4]), v = voz(c, 60), q = z.q, r = enRango(c.r, 33);
      golpes('x...x...x...x...', i => z.p('bomboH', B, i, .85)); golpes('...x..x....x..x.', i => { z.p('caja', B, i, .42, 0, .1); z.p('aro', B, i, .3); }); golpes('x.x.x.x.x.x.x.x.', (i) => z.p('hh', B, i, i % 4 ? .13 : .08, .3)); golpes('..o...o...o...o.', i => z.p('shaker', B, i, .2, -.4));
      z.i('sub', r, B, 0, q * .7, .42); z.i('sub', r, B, 3, q * .6, .36); z.i('sub', r, B, 6, q * .4, .36); z.i('sub', r, B, 8, q * .7, .4); z.i('sub', r, B, 11, q * .6, .36); z.i('sub', r + 7 > 44 ? r - 5 : r + 7, B, 14, q * .4, .34);
      if (b > 0) v.forEach(m => z.i('colchon', m, B, 0, q * 3.8, .11, 0, .4));
      if (b > 1) (b % 2 ? [[0, 4], [3, 3], [6, 2], [8, 3], [11, 2], [14, 1]] : [[0, 2], [3, 3], [6, 4], [11, 3], [14, 2]]).forEach(([s, k]) => z.i('pluma', [...v, v[0] + 12, v[1] + 12][k] + 12, B, s, q * .5, .26, .2, .4));
      if (b % 4 === 3) golpes('............xxxx', (i) => z.p('caja', B, i, .2 + (i - 12) * .06)); });
  },
  trap(z) { // 70 pulsos por minuto; los platillos van al doble
    const A = ['Cm', 'Ab', 'Cm', 'G7'];
    z.compases((b, B) => { const c = ac(A[b % 4]), v = voz(c, 60), q = z.q, r = enRango(c.r, 31);
      golpes(b % 2 ? 'x......x..x.....' : 'x.....x...x.....', i => { z.p('bomboH', B, i, .7); z.i('sub', r, B, i, q * (i ? .7 : 1.2), .5); }); golpes('....x.......x...', i => z.p('palma', B, i, .6, 0, .2));
      for (let i = 0; i < 16; i++) z.p('hh', B, i, i % 2 ? .13 : .2, .25); (b % 2 ? [13, 14, 15] : [6]).forEach(i => { z.p('hh', B, i + 1 / 3, .13, .25); z.p('hh', B, i + 2 / 3, .13, .25); }); golpes(b % 2 ? '..........x.....' : '................', i => z.p('hho', B, i, .16, .25));
      (b % 2 ? [[0, 2], [2, 1], [4, 0], [8, 1], [10, 2], [12, 3]] : [[0, 2], [2, 1], [4, 0], [6, 1], [8, 2], [14, 1]]).forEach(([s, k]) => z.i('campana', [...v, v[0] + 12][k] + 12, B, s, q * .9, .22, -.2, .5));
      if (b > 0) v.forEach(m => z.i('colchon', m - 12, B, 0, q * 3.8, .09, .1, .4)); });
  },
  salsa(z) { // clave 2-3 en dos compases
    const A = ['Dm', 'Dm', 'Gm', 'A7', 'Dm', 'Gm', 'A7', 'Dm'];
    z.compases((b, B) => { const c = ac(A[b % 8]), n = ac(A[(b + 1) % 8]), v = voz(c, 62), q = z.q, r = enRango(c.r, 36), s2 = b % 2 === 0;
      golpes(s2 ? '....x...x.......' : 'x.....x.....x...', i => z.p('clave', B, i, .3, .4, .15)); golpes(s2 ? 'x...x.x...x.x...' : 'x.x...x.x...x.x.', i => z.p('cascara', B, i, .17, -.4)); golpes('x.......x.......', i => z.p('cencerroG', B, i, .13, .2));
      golpes('o.o...o.o.o.....', i => z.p('congaB', B, i, .16, -.25)); golpes('....x...........', i => z.p('congaS', B, i, .42, -.25, .1)); golpes('............x.x.', i => z.p('conga', B, i, .52, -.25, .1)); golpes('x.o.x.o.x.o.x.o.', (i, g) => z.p('shaker', B, i, .13 * g, .5));
      if (b % 8 === 0) z.p('plato', B, 0, .15); if (b % 8 === 7) golpes('........x.xxx.x.', i => z.p('timbal', B, i, .4, -.1, .2));
      if (b === 0) z.i('bajo', r, B, 0, q, .6); z.i('bajo', r + 7 > 46 ? r - 5 : r + 7, B, 6, q * 1.4, .62); z.i('bajo', enRango(n.r, 36), B, 12, q * 1.6, .62); // el bajo se adelanta al acorde
      const M = s2 ? [0, 4, 6, 10, 14] : [2, 6, 10, 14], e = [v[0], v[1], v[2], v[0] + 12]; M.forEach((i, k) => { const m = e[[3, 1, 2, 1, 2][k]]; z.i('piano', m, B, i, q * .45, .3, .15, .2); z.i('piano', m + 12, B, i, q * .45, .2, .15, .2); }); golpes(s2 ? '..x.....x...x...' : '....x...x...x...', i => z.i('piano', e[0], B, i, q * .4, .2, .15, .2));
      if (b > 1 && b % 4 >= 2) (s2 ? [[0, 1], [6, 2], [8, 6]] : [[4, 1], [6, 2], [12, 3]]).forEach(([i, d]) => v.forEach(m => z.i('bronce', m + 5 > 76 ? m : m + 12, B, i, q * d * .22, .13, .1, .35))); });
  },
  bachata(z) {
    const A = ['Am', 'G', 'F', 'E7'];
    z.compases((b, B) => { const c = ac(A[b % 4]), v = voz(c, 57), q = z.q, r = enRango(c.r, 33);
      golpes('x...x...x...x...', i => z.p('bomboS', B, i, .4)); golpes('x.oox.oox.oox.oo', (i, g, k) => z.p(k === 'x' ? 'guiraL' : 'guiraC', B, i, .2 * g + .05, .4)); golpes('x.o.x.o.x.o.....', (i, g) => z.p('bongo', B, i, .3 * g, -.35, .1)); golpes('............x...', i => { z.p('bongoB', B, i, .6, -.35, .15); }); golpes('..............o.', i => z.p('bongoB', B, i, .4, -.35));
      z.i('bajo', r, B, 0, q * 1.2, .62); z.i('bajo', r + 7 > 45 ? r - 5 : r + 7, B, 8, q * .8, .52); z.i('bajo', r + 12 > 48 ? r : r + 12, B, 12, q * .8, .58);
      const e = [v[0], v[1], v[2], v[0] + 12, v[1] + 12]; (b % 2 ? [3, 2, 1, 2, 4, 2, 3, 2] : [0, 1, 2, 3, 2, 1, 4, 3]).forEach((k, i) => z.i('guitarra', e[k] + 12, B, i * 2, q * .6, .34, .1, .35));
      golpes('..x...x...x...x.', i => v.forEach(m => z.i('guitarra', m, B, i, q * .2, .11, -.3, .15)));
      if (b > 1 && b % 4 === 3) [12, 13, 14, 15].forEach((i, k) => z.i('guitarra', e[[4, 3, 4, 3][k]] + 12, B, i, q * .25, .3, .1, .4)); });
  },
  house(z) {
    const A = ['Am7', 'Fm', 'CM7', 'G7'].map(x => x === 'Fm' ? 'FM7' : x);
    z.compases((b, B) => { const c = ac(A[b % 4]), v = voz(c, 57), q = z.q, r = enRango(c.r, 33);
      golpes('x...x...x...x...', i => z.p('bomboH', B, i, .95)); golpes('..x...x...x...x.', i => z.p('hho', B, i, .22, .15)); golpes('....x.......x...', i => z.p('palma', B, i, .48, 0, .25)); for (let i = 0; i < 16; i++) z.p('shaker', B, i, i % 2 ? .1 : .16, -.35);
      golpes(b % 2 ? '..x..xx...x..x..' : '..x..xx...x...x.', (i) => z.i('bajoF', i % 5 === 0 ? r + 12 : r, B, i, q * .3, .42));
      if (b > 0) golpes(b % 2 ? 'x..x..x...x.....' : 'x..x..x.......x.', i => v.forEach(m => z.i('pluma', m + 12, B, i, q * .3, .15, .1, .4)));
      if (b > 1) v.forEach(m => z.i('organo', m, B, 0, q * 3.7, .035, -.2, .4)); if (b % 8 === 0) z.p('plato', B, 0, .18); if (b % 4 === 3) golpes('.............xxx', i => z.p('palma', B, i, .2, .1, .2)); });
  },
  funk(z) {
    const A = ['E9', 'E9', 'A9', 'E9'];
    z.compases((b, B) => { const c = ac(A[b % 4]), v = voz(c, 62), q = z.q, r = enRango(c.r, 33);
      golpes('x..x..x...x..x..', (i, g) => z.p('bombo', B, i, i ? .6 : .85)); golpes('....x..o.o..x..o', (i, g) => z.p('caja', B, i, g > .9 ? .55 : .12, 0, .1)); for (let i = 0; i < 16; i++) z.p('hh', B, i, i % 4 === 2 ? .2 : .12, .3); golpes('..............x.', i => z.p('hho', B, i, .16, .3)); golpes('..x...x...x...x.', i => z.p('congaS', B, i, .12, -.5));
      [[0, 0, .5], [3, 0, .3], [5, 12, .2], [6, 10, .4], [10, 7, .3], [12, 10, .25], [14, 12, .3]].forEach(([s, k, d]) => z.i('bajoF', r + k > 52 ? r + k - 12 : r + k, B, s, q * d, .5));
      golpes(b % 2 ? '..xo.xo...xo.xx.' : '..xo..xo..xo..x.', (i, g) => v.forEach(m => z.i('rasguido', m, B, i, q * .12, .3 * g, -.35, .1)));
      if (b > 1 && b % 2) [[0, 1], [3, 1], [6, 3]].forEach(([i, d]) => v.forEach(m => z.i('bronce', m, B, i, q * d * .24, .15, .3, .35))); if (b % 4 === 3) golpes('..........x.xx.x', i => z.p('timbal', B, i, .3, .1, .15)); });
  },
  rock(z) {
    const A = ['A', 'A', 'D', 'A', 'G', 'D', 'A', 'E'];
    z.compases((b, B) => { const c = ac(A[b % 8]), q = z.q, r = enRango(c.r, 40), bj = enRango(c.r, 28);
      golpes(b % 2 ? 'x.....x.x.......' : 'x.......x.x.....', i => z.p('bombo', B, i, .9)); golpes('....x.......x...', i => { z.p('caja', B, i, .75, 0, .2); z.p('palma', B, i, .15); }); golpes('x.x.x.x.x.x.x.x.', i => z.p(b % 8 > 3 ? 'plato' : 'hh', B, i, b % 8 > 3 ? .05 : i % 4 ? .16 : .24, .3)); if (b % 4 === 0) z.p('plato', B, 0, .26, .2, .2);
      golpes('x.x.x.x.x.x.x.x.', i => z.i('bajoF', bj, B, i, q * .45, .4)); golpes(b % 2 ? 'x.xx..x.x.x.x.x.' : 'x.xx..x.x..x..x.', (i, g) => z.i('distor', r + (i === 8 && b % 4 === 3 ? 2 : 0), B, i, q * (i % 4 ? .22 : .42), .2, -.35, .15)); golpes('x.......x.......', i => z.i('distor', r + 12, B, i, q * 1.8, .1, .45, .2));
      if (b > 3) { const e = [57, 60, 62, 64, 67, 69, 72]; (b % 2 ? [[0, 4], [3, 5], [6, 4], [8, 3], [10, 2], [12, 3]] : [[0, 5], [4, 6], [6, 5], [8, 4], [12, 3], [14, 2]]).forEach(([s, k]) => z.i('distor', e[k] + 12, B, s, q * .5, .09, .15, .5)); } if (b % 8 === 7) golpes('........xxxxxxxx', i => z.p(i < 12 ? 'timbal' : 'caja', B, i, .3 + i * .02, (i - 12) / 10)); });
  },
  pop(z) {
    const A = ['C', 'G', 'Am', 'F'];
    z.compases((b, B) => { const c = ac(A[b % 4]), v = voz(c, 60), q = z.q, r = enRango(c.r, 33);
      golpes('x...x...x...x...', i => z.p('bomboH', B, i, .85)); golpes('....x.......x...', i => { z.p('palma', B, i, .4, 0, .2); z.p('caja', B, i, .25); }); golpes('..x...x...x...x.', i => z.p('hho', B, i, .14, .25)); for (let i = 0; i < 16; i += 2) z.p('shaker', B, i, i % 4 ? .18 : .1, -.4);
      golpes('x..x..x.x..x..x.', i => z.i('bajoF', r, B, i, q * .5, .36)); if (b > 0) golpes('x..x..x...x..x..', i => v.forEach(m => z.i('pluma', m, B, i, q * .5, .17, .2, .35))); v.forEach(m => z.i('colchon', m, B, 0, q * 3.8, .06, 0, .4));
      if (b > 1) (b % 2 ? [[0, 4], [2, 4], [4, 3], [7, 2], [8, 3], [12, 1]] : [[0, 2], [3, 3], [6, 4], [8, 4], [10, 3], [14, 2]]).forEach(([s, k]) => z.i('campana', [...v, v[0] + 12, v[1] + 12][k] + 12, B, s, q * .8, .17, -.2, .45)); });
  },
  soft(z) {
    const A = ['CM7', 'Am7', 'Dm7', 'G7', 'Em7', 'Am7', 'FM7', 'G7'];
    z.compases((b, B) => { const c = ac(A[b % 8]), v = voz(c, 57), q = z.q, r = enRango(c.r, 36);
      golpes('x.........x.....', i => z.p('bomboS', B, i, .5)); golpes('....x.......x...', i => z.p('aro', B, i, .3, .1, .4)); for (let i = 0; i < 16; i += 2) z.p('hh', B, i, i % 4 ? .07 : .1, .3); z.i('bajo', r, B, 0, q * 2.2, .5); z.i('bajo', r + 7 > 48 ? r - 5 : r + 7, B, 10, q * 1.2, .38);
      const e = [v[0], v[1], v[2], v[3] || v[0] + 12, v[1] + 12]; [0, 2, 4, 6, 8, 10, 12, 14].forEach((s, i) => z.i('piano', e[[0, 2, 3, 4, 3, 2, 4, 3][i]], B, s, q * 1.1, .2, -.15, .45)); v.forEach(m => z.i('cuerdas', m + 12, B, 0, q * 3.8, .035, .25, .6)); if (b > 1) (b % 2 ? [[0, 6, 4], [6, 2, 3], [8, 8, 2]] : [[0, 4, 2], [4, 4, 3], [8, 6, 4]]).forEach(([s, d, k]) => z.i('campana', e[k] + 12, B, s, d * q / 4, .16, .15, .6)); });
  },
  dance(z) {
    const A = ['Fm', 'Eb', 'C#', 'Eb'];
    z.compases((b, B) => { const c = ac(A[b % 4]), v = voz(c, 60), q = z.q, r = enRango(c.r, 33);
      golpes('x...x...x...x...', i => z.p('bomboH', B, i, 1)); golpes('....x.......x...', i => z.p('palma', B, i, .5, 0, .25)); golpes('..x...x...x...x.', i => { z.p('hho', B, i, .26, .15); z.i('bajoF', r, B, i, q * .42, .46); }); golpes('x.xxx.xxx.xxx.xx', i => z.p('hh', B, i, .1, -.3));
      if (b > 0) golpes('x..x..x..x..x.x.', i => v.forEach(m => { z.i('pluma', m, B, i, q * .4, .2, -.2, .4); z.i('pluma', m + 12, B, i, q * .4, .12, .25, .4); })); if (b > 1) (b % 2 ? [[0, 3], [3, 3], [6, 2], [8, 4], [11, 3], [14, 2]] : [[0, 2], [3, 2], [6, 3], [9, 4], [12, 3], [14, 3]]).forEach(([s, k]) => z.i('cuerdas', [...v, v[0] + 12, v[1] + 12][k] + 12, B, s, q * .6, .14, .1, .45)); if (b % 4 === 3) golpes('........x.x.xxxx', i => z.p('caja', B, i, .12 + i * .018)); if (b % 4 === 0) z.p('plato', B, 0, .22, 0, .3); });
  },
  techno(z) {
    z.compases((b, B) => { const q = z.q, r = 33;
      golpes('x...x...x...x...', i => z.p('bomboH', B, i, 1.05)); golpes('..x...x...x...x.', i => z.p('hho', B, i, .24, .1)); for (let i = 0; i < 16; i++) z.p('hh', B, i, i % 4 === 3 ? .16 : .08, .35); if (b > 0) golpes('....x.......x...', i => z.p('palma', B, i, .32, 0, .3)); golpes(b % 2 ? '...x..x...x..x..' : '...x..x......x..', i => z.p('cencerro', B, i, .1, -.4, .3));
      const n = b % 4 < 2 ? [0, 0, 12, 0, 3, 0, 0, 10, 0, 12, 0, 0, 3, 0, 7, 0] : [0, 0, 12, 0, 5, 0, 0, 10, 0, 12, 0, 1, 3, 0, 7, 12]; n.forEach((k, i) => { if (i % 4) z.i('acido', r + k, B, i, q * .22, .34, 0, .08); }); if (b > 1) golpes('x.....x.........', i => [57, 60, 64].forEach(m => z.i('pluma', m, B, i, q * .5, .16, .2, .7))); if (b % 4 === 3) golpes('............xxxx', i => z.p('caja', B, i, .2)); });
  },
  disco(z) {
    const A = ['Am7', 'Dm7', 'G7', 'CM7', 'FM7', 'Dm7', 'E7', 'E7'];
    z.compases((b, B) => { const c = ac(A[b % 8]), v = voz(c, 60), q = z.q, r = enRango(c.r, 33);
      golpes('x...x...x...x...', i => z.p('bombo', B, i, .95)); golpes('....x.......x...', i => { z.p('caja', B, i, .4, 0, .15); z.p('palma', B, i, .28, 0, .2); }); golpes('x.o.x.o.x.o.x.o.', (i, g, k) => z.p(k === 'o' ? 'hho' : 'hh', B, i, k === 'o' ? .24 : .14, .25)); golpes('..xx..xx..xx..xx', i => z.p('conga', B, i, .16, -.45, .1));
      golpes('x.x.x.x.x.x.x.x.', i => z.i('bajoF', i % 4 === 2 ? r + 12 : r, B, i, q * .4, .46)); golpes('..xo..xo..xo..xo', (i, g) => v.forEach(m => z.i('rasguido', m + 12 > 80 ? m : m + 12, B, i, q * .1, .28 * g, -.4, .1))); if (b > 0) v.forEach(m => z.i('cuerdas', m + 12, B, 0, q * 1.8, .08, .3, .45)); if (b > 1) (b % 2 ? [[8, 0], [10, 1], [12, 2], [14, 3]] : [[8, 3], [11, 2], [14, 1]]).forEach(([s, k]) => z.i('cuerdas', [...v, v[0] + 12][k % 4] + 12, B, s, q * .5, .15, .2, .5)); });
  },
  hiphop(z) {
    const A = ['Dm7', 'Dm7', 'Bb', 'A7'];
    z.compases((b, B) => { const c = ac(A[b % 4]), v = voz(c, 57), q = z.q, r = enRango(c.r, 31), sw = i => i + (i % 2 ? .28 : 0); // con el balanceo típico
      golpes(b % 2 ? 'x......x..x.....' : 'x..x...x..x.....', i => z.p('bombo', B, sw(i), i ? .8 : 1)); golpes('....x.......x...', i => z.p('caja', B, i, .85, 0, .15)); for (let i = 0; i < 16; i += 2) z.p('hh', B, i, i % 4 ? .15 : .24, .25); golpes('.......x.......x', i => z.p('hh', B, sw(i), .12, .25));
      [[0, 0, .9], [7, 0, .4], [10, 7, .6], [14, 10, .3]].forEach(([s, k, d]) => z.i('sub', r + k, B, sw(s), q * d, .42)); golpes('x.....x.........', i => v.forEach(m => z.i('piano', m, B, i, q * 1.1, .15, -.2, .3))); if (b > 1) (b % 2 ? [[4, 3], [6, 2], [8, 1], [11, 2]] : [[2, 2], [4, 3], [8, 3], [10, 2]]).forEach(([s, k]) => z.i('guitarra', v[k % v.length] + 12, B, sw(s), q * .7, .26, .3, .35)); });
  },
  merengue(z) {
    const A = ['C', 'C', 'G7', 'G7', 'G7', 'G7', 'C', 'C'];
    z.compases((b, B) => { const c = ac(A[b % 8]), v = voz(c, 60), q = z.q, r = enRango(c.r, 36);
      golpes('x...x...x...x...', i => z.p('bombo', B, i, .7)); golpes('xoooxoooxoooxooo', (i, g, k) => z.p(k === 'x' ? 'guiraL' : 'guiraC', B, i, k === 'x' ? .24 : .15, .4)); golpes(b % 2 ? 'x..xx.x.x.xxx.x.' : 'x...x...x.x.xxxx', (i) => z.p(i % 4 ? 'conga' : 'timbal', B, i, .3, -.35, .1)); golpes('....x.......x...', i => z.p('congaS', B, i, .3, -.3));
      [0, 4, 8, 12].forEach((s, k) => z.i('bajo', k % 2 ? (r + 7 > 47 ? r - 5 : r + 7) : r, B, s, q * .7, .6)); [0, 2, 3, 5, 6, 8, 10, 11, 13, 14].forEach((s, i) => z.i('piano', [...v, v[0] + 12][[0, 2, 1, 3, 2, 0, 2, 1, 3, 2][i]] + 12, B, s, q * .22, .2, .2, .15)); if (b > 1 && b % 4 >= 2) (b % 2 ? [[0, 1], [3, 1], [6, 2], [12, 3]] : [[0, 2], [4, 1], [6, 1], [8, 4]]).forEach(([s, d]) => v.forEach(m => z.i('bronce', m + 12, B, s, q * d * .22, .12, -.1, .3))); });
  },
  reggae(z) {
    const A = ['Am', 'G', 'F', 'G'];
    z.compases((b, B) => { const c = ac(A[b % 4]), v = voz(c, 60), q = z.q, r = enRango(c.r, 33);
      golpes('........x.......', i => { z.p('bomboH', B, i, .95); z.p('aro', B, i, .55, 0, .35); }); golpes('x.x.x.x.x.x.x.x.', i => z.p('hh', B, i, i % 4 === 2 ? .2 : .12, .3)); if (b % 4 === 3) golpes('............x.xx', i => z.p('timbal', B, i, .3, -.2, .3));
      golpes('....x.......x...', i => v.forEach(m => { z.i('rasguido', m, B, i, q * .25, .34, -.3, .3); z.i('piano', m, B, i, q * .22, .12, .3, .3); })); golpes('..xx..xx..xx..xx', i => v.forEach(m => z.i('organo', m, B, i, q * .16, .06, .25, .2))); [[0, 0, .9], [3, 0, .4], [6, 7, .5], [8, 12, .7], [11, 7, .4], [14, 3, .4]].forEach(([s, k, d]) => z.i('bajo', r + k > 50 ? r + k - 12 : r + k, B, s, q * d, .66)); if (b > 1 && b % 2) [[0, 4], [3, 3], [6, 2], [8, 3]].forEach(([s, k]) => z.i('campana', [...v, v[0] + 12, v[1] + 12][k], B, s, q * .8, .16, .2, .7)); });
  },
  tango(z) { // marcato en cuatro y arrastre
    const A = ['Am', 'Am', 'E7', 'E7', 'E7', 'E7', 'Am', 'Am'];
    z.compases((b, B) => { const c = ac(A[b % 8]), v = voz(c, 57), q = z.q, r = enRango(c.r, 33), sinc = b % 4 === 3;
      (sinc ? [0, 6, 8, 14] : [0, 4, 8, 12]).forEach((s, k) => { z.i('bajo', k % 2 ? (r + 7 > 45 ? r - 5 : r + 7) : r, B, s, q * .5, .62); v.forEach(m => { z.i('piano', m, B, s, q * .3, .2, .2, .2); z.i('acordeon', m, B, s, q * .22, .1, -.25, .15); }); z.p('bomboS', B, s, .3); }); golpes('...............x', i => z.i('bajo', r - 1, B, i, q * .22, .4)); golpes('..o...o...o...o.', i => z.p('aro', B, i, .06, .3));
      const e = [...v, v[0] + 12, v[1] + 12, v[2] + 12]; if (b > 0) (b % 2 ? [[0, 3, 5], [3, 1, 4], [4, 4, 3], [8, 2, 4], [10, 2, 3], [12, 4, 2]] : [[0, 6, 4], [6, 2, 5], [8, 1, 4], [9, 1, 3], [10, 2, 2], [12, 4, 3]]).forEach(([s, d, k]) => { z.i('acordeon', e[k] + 12, B, s, d * q / 4 * .85, .2, -.15, .35); if (b % 8 > 3) z.i('cuerdas', e[k] + 12, B, s, d * q / 4 * .9, .1, .3, .45); }); });
  },
  folklore(z) { // chacarera: seis por ocho y tres por cuatro a la vez; cada pulso se divide en tres
    const A = ['Am', 'G', 'F', 'E7'], T = 4 / 3;
    z.compases((b, B) => { const c = ac(A[b % 4]), v = voz(c, 57), q = z.q, r = enRango(c.r, 40); [0, 6].forEach(o => { [[1, .75], [2, .6], [4, .85], [5, .5]].forEach(([k, g]) => z.p(k === 4 ? 'bombo' : 'bomboS', B, (o + k) * T, g * .8, 0, .15)); [0, 3].forEach(k => z.p('aro', B, (o + k) * T, .3, .2, .15)); });
      [0, 6].forEach(o => { z.i('bajo', r, B, (o + 2) * T, q * .5, .4); z.i('bajo', r + 7 > 50 ? r - 5 : r + 7, B, (o + 4) * T, q * .5, .4); [0, 1, 2, 3, 4, 5].forEach(k => v.forEach((m, j) => z.i('guitarra', m, B, (o + k) * T + j * .06, q * (k % 3 === 2 ? .12 : .28), k === 0 || k === 3 ? .2 : .12, -.2, .2))); });
      if (b > 0) { const e = [...v, v[0] + 12, v[1] + 12, v[2] + 12]; (b % 2 ? [[0, 5], [1, 4], [2, 3], [4, 4], [6, 3], [8, 2], [10, 1]] : [[0, 3], [2, 4], [3, 5], [5, 4], [6, 4], [9, 3]]).forEach(([s, k]) => z.i(b % 8 > 3 ? 'cuerdas' : 'guitarra', e[k] + 12, B, s * T, q * .6, b % 8 > 3 ? .16 : .34, .2, .4)); } });
  },
  caminata(z) {
    const A = ['CM7', 'Am7', 'FM7', 'G'];
    z.compases((b, B) => { const c = ac(A[b % 4]), v = voz(c, 60), q = z.q, r = enRango(c.r, 36);
      golpes('x.......x.......', i => z.p('bomboS', B, i, .7)); golpes('....x.......x...', i => z.p('aro', B, i, .35, .1, .2)); golpes('..o...o...o...o.', i => z.p('shaker', B, i, .3, -.3));
      z.i('bajo', r, B, 0, q * 1.6, .5); z.i('bajo', r + 7 > 47 ? r - 5 : r + 7, B, 8, q * 1.6, .42); v.forEach(m => z.i('colchon', m, B, 0, q * 3.8, .12, 0, .4)); [[0, 0], [6, 2], [8, 1], [14, 3]].forEach(([s, k]) => z.i('campana', v[k % v.length] + 12, B, s, q, .16, .2, .5)); });
  },
};
/** Arma un ritmo con compases enteros. Devuelve [izquierda, derecha] y sus tiempos. */
export function componer(id, segundos) {
  const R = ritmo(id), q = 60 / R.bpm, comp = q * 4, n = Math.max(3, Math.round(segundos / comp)), dur = n * comp, m = new Mesa(dur, id.length * 991 + R.bpm), K = kit();
  TEMAS[id]({ q, compases: f => { for (let b = 0; b < n; b++) f(b, b * comp); }, p: (k, B, i, g, pan, eco) => m.pon(K[k], B + i * q / 4, g, pan, eco), i: (k, nn, B, i, d, g, pan, eco) => m.pon(nota(k, nn, d), B + i * q / 4, g, pan, eco) });
  m.pon(K.bombo, dur, .8); m.pon(K.plato, dur, .3, 0, .3);
  return { id, bpm: R.bpm, dur, compases: n, ch: m.fin(dur) };
}
export const palillo = () => kit().clave;
export function duracion(id, segundos) { const c = 240 / ritmo(id).bpm; return Math.max(3, Math.round(segundos / c)) * c; }
