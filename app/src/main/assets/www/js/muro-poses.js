// El muro: las poses, la forma del hueco y si el cuerpo pasa. Todo en "cuerpos": de hombros a tobillos = 1, x a la derecha, y hacia arriba, el piso en 0.
const RAD = Math.PI / 180, M = { hombro: .145, cadera: .085, torso: .38, brazo: .21, ante: .19, mano: .075, muslo: .31, canilla: .31, pie: .06, cabeza: .2 };
// ángulos: 0 = hacia abajo, 90 = hacia afuera, 180 = hacia arriba. [nombre, nivel, inclinación, brazo izq, brazo der, pierna izq, pierna der]
export const POSES = [
  ['La estrella', 1, 0, [135, 135], [135, 135], [22, 22], [22, 22]], ['La cruz', 1, 0, [90, 90], [90, 90], [5, 5], [5, 5]], ['Manos arriba', 1, 0, [162, 172], [162, 172], [8, 8], [8, 8]],
  ['El cactus', 1, 0, [90, 178], [90, 178], [10, 10], [10, 10]], ['La jarra', 1, 0, [68, -62], [68, -62], [16, 16], [16, 16]], ['El semáforo', 1, 0, [90, 178], [90, 2], [10, 10], [10, 10]],
  ['La diagonal', 1, 0, [138, 138], [45, 45], [18, 18], [18, 18]], ['La seña', 1, 0, [165, 172], [90, 90], [10, 10], [10, 10]],
  ['La sentadilla', 2, 0, [90, 90], [90, 90], [62, -4], [62, -4]], ['El árbol', 2, 0, [158, 188], [158, 188], [3, 3], [58, -72]], ['El disco', 2, 0, [145, 145], [52, -48], [10, 10], [28, 28]],
  ['La patada', 2, -14, [85, 85], [70, 70], [4, 4], [58, 58]], ['La estocada', 2, 0, [90, 90], [90, 90], [58, 0], [42, 42]], ['El rayo', 2, 20, [40, 40], [150, 150], [30, 30], [8, 8]],
  ['El egipcio', 2, 0, [90, 178], [90, 2], [52, 0], [36, 36]], ['El arco', 2, 24, [172, 200], [38, 38], [14, 14], [14, 14]],
  ['El avión', 3, 38, [128, 128], [112, 112], [58, 58], [2, 2]], ['El sumo', 3, 0, [95, 176], [95, 176], [66, -4], [66, -4]], ['El surfista', 3, -14, [100, 100], [75, 75], [62, -2], [46, 46]],
  ['El karateca', 3, -26, [70, 150], [80, 80], [6, 6], [74, 74]], ['El cangrejo', 3, 0, [80, 5], [80, 5], [66, -4], [66, -4]], ['La garza', 3, 10, [140, 140], [100, 178], [60, -40], [3, 3]],
];
export const espejar = p => [p[0], p[1], -p[2], p[4], p[3], p[6], p[5]];
/** Puntos de la pose: a la izquierda (I) y a la derecha (D) de la pantalla. */
export function figura([, , inc, bI, bD, pI, pD]) {
  const o = { cad: [0, 0] }, s = Math.sin(inc * RAD), c = Math.cos(inc * RAD), v = (a, l, d) => [a[0] + Math.sin(d * RAD) * l, a[1] - Math.cos(d * RAD) * l]; o.cue = [s * M.torso, c * M.torso]; o.cab = [s * (M.torso + M.cabeza), c * (M.torso + M.cabeza)];
  for (const [k, e, b, p] of [['I', -1, bI, pI], ['D', 1, bD, pD]]) { o['h' + k] = [o.cue[0] + e * c * M.hombro, o.cue[1] - e * s * M.hombro]; o['c' + k] = v(o['h' + k], M.brazo, e * b[0]); o['m' + k] = v(o['c' + k], M.ante, e * b[1]); o['d' + k] = v(o['m' + k], M.mano, e * b[1]); o['g' + k] = [e * M.cadera, 0]; o['r' + k] = v(o['g' + k], M.muslo, e * p[0]); o['t' + k] = v(o['r' + k], M.canilla, e * p[1]); o['p' + k] = [o['t' + k][0] + e * M.pie, o['t' + k][1] - .035]; }
  const y = Math.min(o.tI[1], o.tD[1]) - .04; for (const k in o) o[k] = [o[k][0], o[k][1] - y]; return o;
}
const TRAMOS = [['cad', 'cue', 'torso'], ['hI', 'hD', 'torso'], ['gI', 'gD', 'torso'], ['hI', 'gI', 'torso'], ['hD', 'gD', 'torso'], ['cue', 'cab', 'torso'], ['hI', 'cI', 'bI'], ['cI', 'dI', 'bI'], ['hD', 'cD', 'bD'], ['cD', 'dD', 'bD'], ['gI', 'rI', 'pI'], ['rI', 'tI', 'pI'], ['tI', 'pI', 'pI'], ['gD', 'rD', 'pD'], ['rD', 'tD', 'pD'], ['tD', 'pD', 'pD']];
export const TOL = [.115, .092, .076]; // fácil, normal, difícil: cuánto se puede errar, en cuerpos (0,1 son unos 12 cm)
/** Dibuja la silueta con el grosor dado. X e Y pasan de cuerpos a píxeles; k es cuánto mide un cuerpo. */
export function silueta(g, f, X, Y, k, r, extra = 0) {
  g.lineCap = g.lineJoin = 'round'; for (const [a, b] of TRAMOS) { g.lineWidth = 2 * ((/^[pt]/.test(a) || /^c[ID]$/.test(a) ? r * .82 : r) * k + extra); g.beginPath(); g.moveTo(X(f[a][0]), Y(f[a][1])); g.lineTo(X(f[b][0]), Y(f[b][1])); g.stroke(); }
  const q = new Path2D(); ['hI', 'hD', 'gD', 'gI'].forEach((n, i) => q[i ? 'lineTo' : 'moveTo'](X(f[n][0]), Y(f[n][1]))); q.closePath(); g.fill(q); g.beginPath(); g.arc(X(f.cab[0]), Y(f.cab[1]), Math.max(.135, r * 1.15) * k + extra, 0, 7); g.fill();
}
const dist = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1e-9))); return Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t); };
const mezcla = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], med = (a, b) => mezcla(a, b, .5);
/** Los 33 puntos del detector pasan a la misma forma que figura(). n: ancla {x, y, S} en unidades de alto; asp: ancho/alto de la imagen. */
export function cuerpo(p, n, asp) {
  const q = i => [(p[i][0] * asp - n.x) / n.S, (n.y - p[i][1]) / n.S], o = { cue: med(q(11), q(12)), cad: med(q(23), q(24)), cab: med(med(q(7), q(8)), q(0)) }, inv = p[11][0] + p[23][0] < p[12][0] + p[24][0]; // quién queda a la izquierda de la pantalla
  for (const [k, z] of [['I', inv ? 0 : 1], ['D', inv ? 1 : 0]]) { o['h' + k] = q(11 + z); o['c' + k] = q(13 + z); o['m' + k] = q(15 + z); o['d' + k] = med(q(17 + z), q(19 + z)); o['g' + k] = q(23 + z); o['r' + k] = q(25 + z); o['t' + k] = q(27 + z); o['p' + k] = q(31 + z); } return o;
}
const PUNTOS = [['torso', 'cab', 'cab', [0]], ['torso', 'cue', 'cad', [0, .5, 1]], ...['I', 'D'].flatMap(k => [['b' + k, 'h' + k, 'c' + k, [.5, 1]], ['b' + k, 'c' + k, 'm' + k, [.5, 1]], ['b' + k, 'm' + k, 'd' + k, [.8]], ['p' + k, 'g' + k, 'r' + k, [.5, 1]], ['p' + k, 'r' + k, 't' + k, [.5, 1]]])];
/** ¿Pasa por el hueco? Mira dos cosas: que nada del cuerpo quede afuera y que cada brazo y pierna esté donde lo pide la pose. Se prueba con un pequeño corrimiento, porque nadie se para exacto. */
export function encaja(f, c, tol) {
  let mejor = null; for (const e of [1, .95, 1.05]) for (const dx of [0, -.06, .06, -.12, .12]) for (const dy of [0, -.05, .05]) {
    const u = a => [a[0] * e + dx, a[1] * e + dy], mal = {}, n = {}; let fuera = 0, tot = 0; for (const [parte, a, b, L] of PUNTOS) for (const t of L) { const p = u(mezcla(c[a], c[b], t)); let d = 9; for (const [s, z] of TRAMOS) { d = Math.min(d, dist(p, f[s], f[z])); if (d < tol * .5) break; } n[parte] = (n[parte] || 0) + 1; tot++; if (d > tol) { mal[parte] = (mal[parte] || 0) + 1; fuera++; } }
    let lejos = 0; for (const k of ['I', 'D']) for (const [parte, a, w] of [['b' + k, 'c' + k, 1.35], ['b' + k, 'm' + k, 1.6], ['p' + k, 'r' + k, 1.45], ['p' + k, 't' + k, 1.6]]) { const p = u(c[a]), d = Math.hypot(p[0] - f[a][0], p[1] - f[a][1]); if (d > tol * w) { mal[parte] = (mal[parte] || 0) + 1.5; lejos++; } }
    const partes = Object.keys(mal).filter(k => mal[k] / n[k] > .25), x = 1 - (fuera + lejos) / (tot + 8) - Math.abs(dx) * .1 - Math.abs(dy) * .1; if (!mejor || x > mejor.x) mejor = { x, partes, pasa: !partes.length, justo: Math.max(0, Math.min(1, 1 - (fuera + lejos) / (tot + 8))) }; } return mejor;
}
/** La pose como la vería el detector, para el muñeco de la portada del juego y para las pruebas. dada vuelta: imagen sin espejar. */
export function comoPuntos(f, X, Y) {
  const P = Array.from({ length: 33 }, () => [0, 0, 1]), s = (i, a) => { P[i] = [X(a[0]), Y(a[1]), 1]; }, c = f.cab, u = [c[0] - f.cue[0], c[1] - f.cue[1]], l = Math.hypot(...u) || 1, d = [u[1] / l, -u[0] / l], en = (a, b) => [c[0] + d[0] * a + u[0] / l * b, c[1] + d[1] * a + u[1] / l * b]; for (let i = 0; i < 11; i++) s(i, c); s(0, en(0, -.02)); s(7, en(.07, .01)); s(8, en(-.07, .01));
  for (const [k, z] of [['D', 0], ['I', 1]]) { s(11 + z, f['h' + k]); s(13 + z, f['c' + k]); s(15 + z, f['m' + k]); s(17 + z, f['d' + k]); s(19 + z, f['d' + k]); s(21 + z, f['d' + k]); s(23 + z, f['g' + k]); s(25 + z, f['r' + k]); s(27 + z, f['t' + k]); s(29 + z, f['t' + k]); s(31 + z, f['p' + k]); } return P;
}
/** Elige la próxima pose sin repetir las últimas; los niveles se abren a medida que avanza la partida. */
export function sortear(n, dif, usadas) { const tope = Math.min(3, 1 + Math.floor((n + dif * 2) / 4)), piso = n + dif * 2 > 11 ? 2 : 1, L = POSES.filter(p => p[1] <= tope && p[1] >= piso && !usadas.includes(p[0])), p = L[Math.floor(Math.random() * L.length)]; usadas.push(p[0]); if (usadas.length > 6) usadas.shift(); return Math.random() < .5 ? espejar(p) : p; }
export const tiempoMuro = (n, dif) => Math.max([5.2, 3.8, 2.8][dif], [9, 7, 5.6][dif] * .945 ** n);
