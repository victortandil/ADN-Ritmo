// El bailarín de la portada: un esqueleto de mentira que se mueve al tempo que le digan.
import { muneco, TINTAS } from './cuerpo-dibujo.js';
export function pose(t, bpm, e = 1) {
  const w = Math.PI * bpm / 60 * t, s = Math.sin(w), c = Math.cos(w), s2 = Math.abs(Math.sin(w)), k = Math.floor(t * bpm / 60 / 8) % 3, P = Array.from({ length: 33 }, () => [.5, .5, 1]), hx = .5 + .035 * s * e, hy = .545 + .014 * s2 * e, set = (i, x, y) => { P[i] = [x, y, 1]; }, tx = hx - .012 * s, ty = hy - .2;
  for (let i = 0; i < 11; i++) set(i, tx + .018 * s, ty - .115); const mira = Math.sin(w / 4) * .7 * e; set(0, tx + .018 * s + .056 * Math.sin(mira), ty - .104); set(7, tx + .045 * Math.cos(mira) + .018 * s, ty - .115); set(8, tx - .045 * Math.cos(mira) + .018 * s, ty - .115);
  for (const [d, a] of [[1, 0], [-1, 1]]) { const f = d > 0 ? s : -s, up = k === 1 ? Math.max(0, f) : k === 2 ? 1 : 0; set(11 + a, tx + d * .085, ty + .01 * f); const ex = tx + d * (.15 + .03 * up), ey = ty + .1 - .12 * up + .03 * f; set(13 + a, ex, ey); const mx = ex + d * (.02 + .06 * up) - d * .05 * (1 - up) + .03 * c * e, my = ey + .09 - .2 * up - .05 * f * e; set(15 + a, mx, my); set(19 + a, mx + d * .012, my - .02); set(23 + a, hx + d * .05, hy); const lev = Math.max(0, f) * e; set(25 + a, hx + d * (.07 + .025 * lev) + .01 * s, hy + .15 - .02 * lev); set(27 + a, .5 + d * .085 + .012 * lev * d, hy + .31 - .045 * lev); set(31 + a, .5 + d * .115 + .012 * lev * d, hy + .33 - .04 * lev); }
  return P;
}
/** Turna los bailes guardados, en orden al azar, pasando suave de uno a otro. */
export class Elenco {
  constructor(sellos, crear, alCambiar) { this.S = sellos; this.crear = crear; this.avisa = alCambiar; this.i = -1; this.t0 = 0; this.dura = 0; this.sigue(0); }
  sigue(t) {
    for (let n = 0; n < 6; n++) { let i = Math.floor(Math.random() * this.S.length); if (this.S.length > 1 && i === this.i) i = (i + 1) % this.S.length; let f; try { f = this.crear(this.S[i]); } catch (e) { console.warn('elenco', e); } if (!f || f.F.length < 20) continue; this.i = i; this.f = f; this.s = this.S[i]; this.ini = f.F[0].t; this.t0 = t; this.dura = Math.min(24, f.F[f.F.length - 1].t - this.ini); this.previa = this.ultima; this.avisa && this.avisa(this.s); return; }
    this.f = null;
  }
  pose(t) {
    if (!this.f) return null; if (t - this.t0 > this.dura) this.sigue(t); if (!this.f) return null; const u = t - this.t0, q = this.f.pose(this.ini + u), cx = (q[23][0] + q[24][0]) / 2 * .6, k = .415; let p = q.map(v => [.5 + (v[0] - cx) * k, .87 + v[1] * k, Math.max(.35, v[2]), this.f.hondo ? v[3] * k : undefined]);
    if (this.previa && u < .7) { const a = u / .7, e = a * a * (3 - 2 * a); p = p.map((v, i) => [this.previa[i][0] + (v[0] - this.previa[i][0]) * e, this.previa[i][1] + (v[1] - this.previa[i][1]) * e, 1, v[3]]); } this.ultima = p; return p;
  }
}
/** Los que pueden bailar en la portada. El primero se dibuja acá; los demás son modelos 3D. */
export const BAILARINES = { muneco: 'Muñeco ADN', nico: 'Nico', ramos: 'Oficial Ramos', mateo: 'Mateo', lucia: 'Lucía', robot: 'Robot' };
function estelas(g, est, r) { g.save(); g.lineCap = g.lineJoin = 'round'; for (const [k, i] of [['brazoI', 15], ['brazoD', 16], ['piernaI', 27], ['piernaD', 28]]) for (const [gr, al] of [[1.5, .22], [.5, .8]]) for (let j = 1; j < est.length; j++) { const a = est[j - 1][i], b = est[j][i]; g.globalAlpha = al * (j / est.length) ** 1.5; g.strokeStyle = TINTAS[k]; g.lineWidth = r * gr * (.3 + j / est.length); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } g.restore(); }
/** quien: clave de BAILARINES. Mientras carga el 3D, o si falla, baila el muñeco. */
export function animar(lienzo, bpm = () => 100, fondo, elenco, quien) {
  const g = lienzo.getContext('2d'), est = [], es3 = []; let on = true, P3 = null, espera = 0;
  if (quien && quien !== 'muneco' && BAILARINES[quien]) { espera = performance.now() + 4000; import('./bailarin3d.js').then(m => m.Personaje.cargar(`personajes/${quien}.glb`)).then(x => { if (on) P3 = x; else x.soltar(); }).catch(e => console.error('bailarín 3D', e)).finally(() => { espera = 0; }); }
  const f = ms => {
    if (!on || !lienzo.isConnected) return; const d = Math.min(2, devicePixelRatio), W = Math.floor(lienzo.clientWidth * d), H = Math.floor(lienzo.clientHeight * d); if (W && lienzo.width !== W) lienzo.width = W; if (H && lienzo.height !== H) lienzo.height = H; g.clearRect(0, 0, lienzo.width, lienzo.height); const t = ms / 1000; fondo && fondo(g, lienzo.width, lienzo.height, t);
    const pe = elenco && elenco.pose(t), p = pe || pose(t, bpm()); est.push(p); if (est.length > 16) est.shift(); const q = Math.min(lienzo.width / .62, lienzo.height / .86), ox = lienzo.width / 2 - q * .5, oy = lienzo.height / 2 - q * .535;
    if (P3) { try { es3.push(P3.dibujar(g, p, pe ? .415 : .51, ox, oy, q)); if (es3.length > 16) es3.shift(); estelas(g, es3, q * .022); P3.lista(); } catch (e) { console.error('bailarín 3D', e); P3 = null; } }
    if (!P3 && performance.now() > espera) { g.save(); g.translate(ox, oy); muneco(g, p, q, q, est); g.restore(); } requestAnimationFrame(f);
  };
  requestAnimationFrame(f); return () => { on = false; if (P3) { P3.soltar(); P3 = null; } };
}
