// El muro: las poses, la forma del hueco y si el cuerpo pasa. Todo en "cuerpos": de hombros a tobillos = 1, x a la derecha, y hacia arriba, el piso en 0.
const RAD = Math.PI / 180;
export const MEDIDA = { hombro: .145, cadera: .085, torso: .38, brazo: .21, ante: .19, mano: .075, muslo: .31, canilla: .31, pie: .06, cabeza: .2 }; // un cuerpo promedio; en la partida se mide a cada uno
// ángulos: 0 = hacia abajo, 90 = hacia afuera, 180 = hacia arriba. [nombre, nivel, inclinación, brazo izq, brazo der, pierna izq, pierna der]
export const POSES = [
  ['La estrella', 1, 0, [135, 135], [135, 135], [22, 22], [22, 22]], ['La cruz', 1, 0, [90, 90], [90, 90], [5, 5], [5, 5]], ['Manos arriba', 1, 0, [162, 172], [162, 172], [8, 8], [8, 8]],
  ['El cactus', 1, 0, [90, 178], [90, 178], [10, 10], [10, 10]], ['La jarra', 1, 0, [68, -62], [68, -62], [16, 16], [16, 16]], ['El semáforo', 1, 0, [90, 178], [90, 2], [10, 10], [10, 10]],
  ['La diagonal', 1, 0, [138, 138], [45, 45], [18, 18], [18, 18]], ['La seña', 1, 0, [165, 172], [90, 90], [10, 10], [10, 10]],
  ['La sentadilla', 2, 0, [90, 90], [90, 90], [62, -4], [62, -4]], ['El árbol', 2, 0, [158, 188], [158, 188], [3, 3], [58, -72]], ['El disco', 2, 0, [145, 145], [52, -48], [10, 10], [28, 28]],
  ['La patada', 2, -14, [85, 85], [70, 70], [4, 4], [58, 58]], ['La estocada', 2, 0, [90, 90], [90, 90], [58, 0], [42, 42]], ['El rayo', 2, 20, [40, 40], [150, 150], [30, 30], [8, 8]],
  ['El egipcio', 2, 0, [90, 178], [90, 2], [52, 0], [36, 36]], ['El arco', 2, 22, [166, 182], [38, 38], [14, 14], [14, 14]],
  ['El avión', 3, 38, [128, 128], [112, 112], [58, 58], [2, 2]], ['El sumo', 3, 0, [95, 176], [95, 176], [66, -4], [66, -4]], ['El surfista', 3, -14, [100, 100], [75, 75], [62, -2], [46, 46]],
  ['El karateca', 3, -26, [70, 150], [80, 80], [6, 6], [74, 74]], ['El cangrejo', 3, 0, [80, 5], [80, 5], [66, -4], [66, -4]], ['La garza', 3, 10, [140, 140], [100, 178], [60, -40], [3, 3]],
  ['El soldado', 2, 0, [8, 5], [96, 216], [4, 4], [4, 4]], ['El techo', 2, 0, [125, 212], [125, 212], [14, 14], [14, 14]], ['El espantapájaros', 2, 0, [90, 2], [90, 2], [8, 8], [8, 8]], ['El robot', 2, 0, [62, 150], [62, 18], [10, 10], [10, 10]],
  ['El vaquero', 2, 0, [52, -48], [90, 178], [34, -12], [34, -12]], ['El tobogán', 2, 22, [112, 112], [68, 68], [20, 20], [20, 20]], ['El pingüino', 2, 0, [24, 74], [24, 74], [4, 4], [4, 4]], ['Las agujas', 2, 0, [166, 166], [32, 32], [4, 4], [4, 4]],
  ['El ninja', 3, 0, [90, 176], [120, 120], [64, -4], [40, 40]], ['La bailarina', 3, 0, [158, 190], [158, 190], [3, 3], [48, 48]], ['El boxeador', 3, 0, [66, 166], [66, 166], [32, 4], [32, 4]], ['La gran equis', 3, 0, [142, 142], [142, 142], [38, 38], [38, 38]],
  ['El gimnasta', 3, 28, [164, 186], [52, -48], [24, 24], [24, 24]], ['El remolino', 3, -20, [60, 60], [162, 162], [50, -4], [36, 36]], ['El gladiador', 3, 0, [52, -48], [168, 172], [62, -2], [44, 44]], ['El cuatro', 3, 0, [90, 90], [90, 90], [3, 3], [68, -62]],
  ['El tenista', 3, -14, [60, 60], [138, 168], [34, 6], [28, 28]], ['La tetera', 3, 14, [52, -48], [84, 150], [5, 5], [22, 22]], ['El relámpago', 3, 18, [118, 58], [118, 178], [30, -8], [16, 16]], ['El patinador', 3, 16, [118, 118], [96, 96], [52, 52], [6, 6]],
  ['El ventilador', 4, 42, [135, 135], [48, 48], [60, 60], [3, 3]], ['El bailarín ruso', 4, 0, [90, 90], [90, 90], [64, -8], [72, 72]], ['La grúa', 4, 0, [120, 96], [120, 96], [3, 3], [86, 6]], ['La garza loca', 4, -18, [165, 165], [90, 178], [4, 4], [66, -34]],
  ['El sumo enojado', 4, 0, [168, 174], [84, 5], [66, -4], [66, -4]], ['La estocada profunda', 4, -8, [90, 90], [164, 164], [72, 2], [60, 60]], ['El escorpión', 4, 38, [160, 160], [96, 96], [66, 100], [3, 3]], ['El skater', 4, 18, [125, 125], [70, 70], [58, -14], [58, -14]],
  ['El molinete', 4, -32, [34, 34], [150, 150], [3, 3], [64, 64]], ['El hechicero', 4, 0, [62, 165], [125, 212], [54, -62], [3, 3]], ['El limbo', 4, -30, [140, 175], [100, 100], [44, -12], [40, 10]], ['El trapecista', 4, 26, [150, 178], [62, 5], [56, -30], [6, 6]],
];
export const espejar = p => [p[0], p[1], -p[2], p[4], p[3], p[6], p[5]];
/** Puntos de la pose, con las medidas de quien juega: a la izquierda (I) y a la derecha (D) de la pantalla. */
export function figura([, , inc, bI, bD, pI, pD], M = MEDIDA) {
  const o = { cad: [0, 0] }, s = Math.sin(inc * RAD), c = Math.cos(inc * RAD), v = (a, l, d) => [a[0] + Math.sin(d * RAD) * l, a[1] - Math.cos(d * RAD) * l]; o.cue = [s * M.torso, c * M.torso]; o.cab = [s * (M.torso + M.cabeza), c * (M.torso + M.cabeza)];
  for (const [k, e, b, p] of [['I', -1, bI, pI], ['D', 1, bD, pD]]) { o['h' + k] = [o.cue[0] + e * c * M.hombro, o.cue[1] - e * s * M.hombro]; o['c' + k] = v(o['h' + k], M.brazo, e * b[0]); o['m' + k] = v(o['c' + k], M.ante, e * b[1]); o['d' + k] = v(o['m' + k], M.mano, e * b[1]); o['g' + k] = [e * M.cadera, 0]; o['r' + k] = v(o['g' + k], M.muslo, e * p[0]); o['t' + k] = v(o['r' + k], M.canilla, e * p[1]); o['p' + k] = [o['t' + k][0] + e * M.pie, o['t' + k][1] - .035]; }
  const y = Math.min(o.tI[1], o.tD[1]) - .04; for (const k in o) o[k] = [o[k][0], o[k][1] - y]; Object.defineProperty(o, 'cr', { value: Math.max(.135, M.cabeza * .68) }); return o;
}
const TRAMOS = [['cad', 'cue', 'torso'], ['hI', 'hD', 'torso'], ['gI', 'gD', 'torso'], ['hI', 'gI', 'torso'], ['hD', 'gD', 'torso'], ['cue', 'cab', 'torso'], ['hI', 'cI', 'bI'], ['cI', 'dI', 'bI'], ['hD', 'cD', 'bD'], ['cD', 'dD', 'bD'], ['gI', 'rI', 'pI'], ['rI', 'tI', 'pI'], ['tI', 'pI', 'pI'], ['gD', 'rD', 'pD'], ['rD', 'tD', 'pD'], ['tD', 'pD', 'pD']];
export const TOL = [.115, .092, .076]; // fácil, normal, difícil: cuánto se puede errar, en cuerpos (0,1 son unos 12 cm)
/** Dibuja la silueta con el grosor dado. X e Y pasan de cuerpos a píxeles; k es cuánto mide un cuerpo. */
export function silueta(g, f, X, Y, k, r, extra = 0) {
  g.lineCap = g.lineJoin = 'round'; for (const [a, b] of TRAMOS) { g.lineWidth = 2 * ((/^[pt]/.test(a) || /^c[ID]$/.test(a) ? r * .82 : r) * k + extra); g.beginPath(); g.moveTo(X(f[a][0]), Y(f[a][1])); g.lineTo(X(f[b][0]), Y(f[b][1])); g.stroke(); }
  const q = new Path2D(); ['hI', 'hD', 'gD', 'gI'].forEach((n, i) => q[i ? 'lineTo' : 'moveTo'](X(f[n][0]), Y(f[n][1]))); q.closePath(); g.fill(q); g.beginPath(); g.arc(X(f.cab[0]), Y(f.cab[1]), Math.max(f.cr || .135, r * 1.15) * k + extra, 0, 7); g.fill();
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
// ---------- lectura del cuerpo ----------
/** ¿Está con los brazos en cruz? Así se ven todos los largos sin que nada se tape ni se acorte. */
export const enCruz = c => ['I', 'D'].every(k => { const a = Math.abs(c['m' + k][0] - c['h' + k][0]), y = Math.abs(c['m' + k][1] - c['h' + k][1]); return a > .27 && y < .2; });
/** Largos de un cuadro, en cuerpos. */
export function largos(c) { const d = (a, b) => Math.hypot(c[a][0] - c[b][0], c[a][1] - c[b][1]), dos = (a, b) => (d(a + 'I', b + 'I') + d(a + 'D', b + 'D')) / 2; return { hombro: d('hI', 'hD') / 2, cadera: d('gI', 'gD') / 2, torso: d('cue', 'cad'), brazo: dos('h', 'c'), ante: dos('c', 'm'), mano: dos('m', 'd'), muslo: dos('g', 'r'), canilla: dos('r', 't'), cabeza: d('cue', 'cab') }; }
/** Junta muchos cuadros en las medidas de una persona: la mediana, sin aceptar disparates del detector. */
export function medidas(L) { const o = { ...MEDIDA }; for (const k in MEDIDA) { const v = L.map(x => x[k]).filter(Number.isFinite).sort((a, b) => a - b); if (v.length) o[k] = Math.max(MEDIDA[k] * .62, Math.min(MEDIDA[k] * 1.6, v[v.length >> 1])); } o.mano = Math.max(.05, Math.min(.09, o.mano)); return o; }
// ---------- poses de a dos ----------
// inc: + hacia el compañero. fuera y dentro: brazos del lado de afuera y del compañero. alto: a qué altura se tocan las manos (0 abajo, 1 arriba). pf y pd: piernas de afuera y de adentro
export const DUOS = [
  ['El puente', { alto: 1, flex: .8, fuera: [14, 8], pf: [8, 8], pd: [8, 8] }], ['¡Chóquenla!', { alto: .72, flex: .72, fuera: [90, 90], pf: [16, 16], pd: [10, 10] }], ['El abanico', { alto: .3, flex: 1, inc: -20, fuera: [128, 128], pf: [30, 30], pd: [6, 6] }],
  ['La estrella doble', { alto: .5, flex: 1, fuera: [135, 135], pf: [24, 24], pies: true }], ['La montaña', { alto: 1, flex: .75, inc: 13, fuera: [22, 14], pf: [32, 32], pd: [2, 2] }], ['El molino', { alto: .45, flex: .95, fuera: [[172, 172], [18, 8]], pf: [14, 14], pd: [14, 14] }],
  ['Los patinadores', { n: 2, alto: .15, flex: .95, inc: -10, fuera: [100, 100], pf: [52, 52], pd: [3, 3] }], ['El balancín', { n: 2, alto: .5, flex: .9, fuera: [90, 90], baja: true }], ['El paraguas', { n: 2, tapa: true }],
  ['La doble V', { alto: .05, flex: .95, inc: -12, fuera: [160, 168], pf: [20, 20], pd: [16, 16] }], ['El viento', { n: 2, alto: .5, flex: .9, inc: [20, -20], fuera: [[128, 128], [60, 60]], pf: [14, 14], pd: [14, 14] }], ['Los sumos', { n: 2, alto: .7, flex: .9, fuera: [90, 176], pf: [60, -4], pd: [60, -4] }],
  ['Los flamencos', { n: 3, alto: .6, flex: .9, fuera: [150, 165], pf: [58, -72], pd: [3, 3] }], ['La doble patada', { n: 3, alto: .85, flex: .8, inc: 10, fuera: [70, 70], pf: [66, 66], pd: [3, 3] }],
  ['El saludo real', { alto: .9, flex: .9, fuera: [52, -48], pf: [10, 10], pd: [10, 10] }], ['El trencito', { alto: .5, flex: .85, fuera: [90, 178], pf: [22, 22], pd: [12, 12] }], ['Las mariposas', { alto: .8, flex: .9, fuera: [128, 62], pf: [12, 12], pd: [12, 12] }],
  ['El columpio', { n: 2, alto: .1, flex: 1, inc: -22, fuera: [52, -48], pf: [28, 28], pd: [10, 10] }], ['La reverencia', { n: 2, alto: .4, flex: .9, inc: [16, -16], fuera: [[168, 172], [52, -48]], pf: [12, 12], pd: [12, 12] }], ['La escalera', { n: 2, alto: .6, flex: .9, fuera: [162, 166], baja: true }],
  ['Los surfistas', { n: 3, alto: .5, flex: .9, inc: [16, -16], fuera: [[120, 120], [70, 70]], pf: [[50, -2], [42, 42]], pd: [[40, 40], [50, -4]] }], ['Las bailarinas', { n: 3, alto: 1, flex: .8, fuera: [150, 188], pf: [50, 50], pd: [3, 3] }],
  ['El tango', { n: 3, alto: .6, flex: .85, inc: [20, -20], fuera: [[160, 160], [100, 100]], pf: [[56, 0], [32, 32]], pd: [[24, 24], [26, -4]] }], ['Los guerreros', { n: 3, alto: .75, flex: .9, fuera: [162, 168], pf: [60, 0], pd: [30, 30] }],
  ['El arco de rodillas', { n: 3, alto: 1, flex: .95, fuera: [90, 90], pf: [3, 3], pd: [52, -60] }], ['La pirámide', { n: 3, alto: 1, flex: .65, inc: 18, fuera: [150, 150], pf: [42, 42], pd: [10, 10] }], ['El espejo roto', { n: 3, alto: .5, flex: .95, fuera: [[90, 178], [90, 2]], pf: [[50, 50], [58, -4]], pd: [[3, 3], [40, 40]] }],
  ['Las grúas', { n: 4, alto: .8, flex: .85, fuera: [120, 96], pf: [86, 6], pd: [3, 3] }], ['El avión doble', { n: 4, alto: .5, flex: 1, inc: -32, fuera: [122, 122], pf: [56, 56], pd: [2, 2] }], ['Los karatecas', { n: 4, alto: .9, flex: .8, inc: 16, fuera: [62, 150], pf: [74, 74], pd: [3, 3] }],
  ['Los rusos', { n: 4, alto: .8, flex: .95, fuera: [90, 90], pf: [72, 72], pd: [62, -6] }], ['El desequilibrio', { n: 4, alto: .55, flex: .9, inc: [26, -26], fuera: [[140, 140], [60, 60]], pf: [[54, 54], [6, 6]], pd: [[3, 3], [32, 32]] }], ['El cisne', { n: 4, alto: .3, flex: 1, inc: -24, fuera: [150, 184], pf: [60, -36], pd: [3, 3] }],
];
/** Arma las dos figuras de una pose compartida según el tamaño de cada uno. J: [{M, S, y}] izquierda y derecha, y c: el centro; todo en altos de imagen. Devuelve [{f, x}]. */
export function armarDuo([, d, vuelta], J, c) {
  const de = (v, i) => v[vuelta ? 1 - i : i]; // en las que cada uno hace algo distinto, a veces se cambian los papeles
  const [chico, grande] = J[0].S * (1 + J[0].M.cabeza) <= J[1].S * (1 + J[1].M.cabeza) ? [0, 1] : [1, 0], R = J.map(j => (j.M.brazo + j.M.ante + j.M.mano * .6) * j.S * .96), hacer = (i, fuera, dentro, pf, pd, inc = 0) => { const p = ['', 0, inc, fuera, dentro, pf, pd]; return figura(i ? espejar(p) : p, J[i].M); }; let X = J.map(j => j.S * .42), F = [];
  const cada = (v, i) => v && Array.isArray(v[0]) ? de(v, i) : v, base = (i, a) => { if (d.tapa) return i === grande ? hacer(i, [52, -48], [100, 100], [14, 14], [8, 8]) : hacer(i, [48, -52], [48, -52], [58, -6], [58, -6]); if (d.baja && i === chico) return hacer(i, d.fuera, [90, 90], [60, -4], [60, -4]); return hacer(i, cada(d.fuera, i), [90, 90], cada(d.pf, i) || [10, 10], d.pies ? [a, a] : cada(d.pd, i) || [10, 10], Array.isArray(d.inc) ? de(d.inc, i) : d.inc || 0); };
  const H = i => { const h = F[i][i ? 'hI' : 'hD']; return { u: h[1] * J[i].S - J[i].y, x: Math.abs(h[0]) * J[i].S * (Math.sign(h[0]) === (i ? -1 : 1) ? 1 : -1) }; }; let P = null;
  for (let v = 0; v < 4; v++) {
    F = J.map((j, i) => base(i, Math.asin(Math.max(0, Math.min(.68, (X[i] - j.M.cadera * j.S) / ((j.M.muslo + j.M.canilla) * j.S)))) / RAD)); const h = [H(0), H(1)];
    if (d.tapa) { const g = grande, k = chico, cab = F[k].cab, u = Math.max((cab[1] + F[k].cr + .12) * J[k].S - J[k].y, h[g].u - R[g] * .5), al = Math.sqrt(Math.max(0, R[g] ** 2 - (u - h[g].u) ** 2)), sep = Math.max(.36 * (J[0].S + J[1].S), Math.min(.5 * (J[0].S + J[1].S), h[g].x + al * .97)); X = J.map(j => sep * j.S / (J[0].S + J[1].S)); P = { u, x: (g ? -1 : 1) * Math.min(X[k], h[g].x + al - X[g]) }; }
    else { const lo = Math.max(...h.map((q, i) => q.u - R[i] * .82)), hi = Math.min(...h.map((q, i) => q.u + R[i] * .86)), u = lo < hi ? lo + (hi - lo) * d.alto : (lo + hi) / 2; X = J.map((j, i) => Math.max(j.S * .3, h[i].x + Math.sqrt(Math.max(.0001, R[i] ** 2 - (u - h[i].u) ** 2)) * d.flex)); P = { u, x: 0 }; }
  }
  return J.map((j, i) => { const f = F[i], s = i ? 'I' : 'D', x = c + (i ? 1 : -1) * X[i]; if (!d.tapa || i === grande) { const h = f['h' + s], t = [(c + P.x - x) / j.S, (P.u + j.y) / j.S], a = j.M.brazo, b = j.M.ante + j.M.mano * .6, vx = t[0] - h[0], vy = t[1] - h[1], L = Math.max(Math.abs(a - b) + .02, Math.min((a + b) * .995, Math.hypot(vx, vy))), ex = vx / (Math.hypot(vx, vy) || 1), ey = vy / (Math.hypot(vx, vy) || 1), p = (a * a + L * L - b * b) / 2 / L, q = Math.sqrt(Math.max(0, a * a - p * p)), n = [1, -1].map(z => [h[0] + ex * p - ey * q * z, h[1] + ey * p + ex * q * z]).sort((u, v) => u[1] - v[1])[0], w = [h[0] + ex * L, h[1] + ey * L], l = Math.hypot(w[0] - n[0], w[1] - n[1]) || 1, g = [(w[0] - n[0]) / l, (w[1] - n[1]) / l]; f['c' + s] = n; f['m' + s] = [n[0] + g[0] * j.M.ante, n[1] + g[1] * j.M.ante]; f['d' + s] = [n[0] + g[0] * (j.M.ante + j.M.mano), n[1] + g[1] * (j.M.ante + j.M.mano)]; } return { f, x }; });
}
/** Qué niveles pueden salir: arranca fácil, sube rápido y más adelante las fáciles dejan de aparecer. */
const rango = (n, dif) => { const x = n + dif * 2.5; return [x > 14 ? 3 : x > 7 ? 2 : 1, Math.min(4, 1 + Math.floor(x / 2.5))]; }, elegir = (L, nivel, [piso, tope], usadas) => { const V = L.filter(p => nivel(p) >= piso && nivel(p) <= tope), N = V.filter(p => !usadas.includes(p[0])); return N.length ? N : V; };
export function sortearDuo(n, dif, usadas) { const L = elegir(DUOS, p => p[1].n || 1, rango(n, dif), usadas), p = L[Math.floor(Math.random() * L.length)]; usadas.push(p[0]); if (usadas.length > 9) usadas.shift(); return [...p, Math.random() < .5]; }
/** Elige la próxima pose sin repetir las últimas; los niveles se abren a medida que avanza la partida. */
export function sortear(n, dif, usadas) { const L = elegir(POSES, p => p[1], rango(n, dif), usadas), p = L[Math.floor(Math.random() * L.length)]; usadas.push(p[0]); if (usadas.length > 14) usadas.shift(); return Math.random() < .5 ? espejar(p) : p; }
export const tiempoMuro = (n, dif) => Math.max([5.2, 3.8, 2.8][dif], [9, 7, 5.6][dif] * .945 ** n);
