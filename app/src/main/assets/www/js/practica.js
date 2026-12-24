// Modo práctica: cuánto de la canción sale bien y qué corregir. Sin puntos.
export const VELES = [[.5, '🐢', '0,5x'], [.75, '🚶', '0,75x'], [1, '🏃', '1x']];
const BIEN = .5; // desde qué parecido (0 a 1) un momento cuenta como bien hecho
/** La canción partida en momentos de 0,4 s; de cada uno vale la última pasada. */
export class Progreso {
  constructor(dur, bpm) {
    this.dur = dur; this.n = Math.max(1, Math.ceil(dur / .4 - .001)); this.s = new Float32Array(this.n); this.c = new Uint16Array(this.n); this.v = new Int32Array(this.n).fill(-1); this.vuelta = 0;
    const k = Math.min(8, Math.max(2, Math.round(dur / 5))), q = bpm ? 60 / bpm : 0; this.partes = Array.from({ length: k }, (_, i) => { const x = j => j === k ? dur : q ? Math.round(dur * j / k / q) * q : dur * j / k; return { a: x(i), b: x(i + 1) }; });
  }
  nueva() { this.vuelta++; }
  sumar(t, x) { const i = Math.min(this.n - 1, Math.max(0, Math.floor(t / this.dur * this.n))); if (this.v[i] !== this.vuelta) { this.v[i] = this.vuelta; this.s[i] = 0; this.c[i] = 0; } this.s[i] += x; this.c[i]++; }
  rango(a, b) { let n = 0, k = 0, hecho = 0; for (let i = 0; i < this.n; i++) { const t = (i + .5) / this.n * this.dur; if (t < a || t >= b) continue; n++; if (this.c[i]) { hecho++; if (this.s[i] / this.c[i] >= BIEN) k++; } } return { pct: n ? Math.round(k / n * 100) : 0, visto: n ? hecho / n : 0 }; }
  get pct() { return this.rango(0, this.dur).pct; }
  get dificil() { let r = -1, m = 101; this.partes.forEach((p, i) => { const x = this.rango(p.a, p.b); if (x.visto > .5 && x.pct < m) { m = x.pct; r = i; } }); return r; }
}
const PARTES = { brazoI: ['brazo izquierdo', 11, 15, [0, 1]], brazoD: ['brazo derecho', 12, 16, [2, 3]], piernaI: ['pierna izquierda', 23, 27, [4, 5]], piernaD: ['pierna derecha', 24, 28, [6, 7]] };
/** Junta lo de los últimos instantes y dice una sola cosa por vez. */
export class Guia {
  constructor() { this.e = {}; this.total = {}; for (const k in PARTES) { this.e[k] = { d: 0, y: 0, x: 0 }; this.total[k] = 0; } this.x = 0; this.mov = 1; this.n = 0; }
  sumar(fan, p, asp, valor) {
    if (!fan.difs) return; const S = fan.m.S, q = fan.mejorPose, f = this.n++ < 5 ? .5 : .14, u = i => [p[i][0] * asp / S, p[i][1] / S], mez = (o, k, v) => { o[k] += (v - o[k]) * f; }, cu = (u(23)[0] + u(24)[0]) / 2, cg = (q[23][0] + q[24][0]) / 2; this.x += (valor - this.x) * f; this.mov += (fan.mov - this.mov) * f;
    for (const k in PARTES) { const [, a, b, H] = PARTES[k], o = this.e[k], A = u(a), B = u(b), lado = Math.sign(q[a][0] - cg) || 1; mez(o, 'd', Math.max(...H.map(i => fan.difs[i])) / (k.startsWith('pierna') ? .38 : .5)); mez(o, 'y', (B[1] - A[1]) - (q[b][1] - q[a][1])); mez(o, 'x', lado * ((q[b][0] - cg) - (B[0] - cu))); this.total[k] += o.d; }
  }
  /** Por parte: true si acompaña al fantasma. */
  get estado() { const r = {}; for (const k in PARTES) { const m = this['m' + k] ? 1.25 : 1; r[k] = this['m' + k] = this.e[k].d < m; } return r; }
  decir() {
    if (this.mov < .32) return ['', '👻', 'Movete con el fantasma', 'Seguilo aunque no te salga perfecto']; const [k, o] = Object.entries(this.e).sort((a, b) => b[1].d - a[1].d)[0], pierna = k.startsWith('pierna'); if (this.x > .78 && o.d < 1) return ['bien', '🔥', '¡Eso es!', 'Te está saliendo igual']; if (o.d < 1) return this.x >= BIEN ? ['bien', '🙌', '¡Vas bien!', 'Seguí así'] : ['', '👀', 'Casi', 'Seguí el ritmo del fantasma'];
    const N = PARTES[k][0].replace(/^./, c => c.toUpperCase()), em = pierna ? '🦶' : '🖐', ay = Math.abs(o.y), ax = Math.abs(o.x); if (Math.max(ay, ax) < .12) return ['mal', em, N, 'Seguí el recorrido del fantasma']; if (ay >= ax) return ['mal', em, N, o.y > 0 ? 'Más arriba' : 'Más abajo']; return ['mal', em, N, o.x > 0 ? (pierna ? 'Más abierta' : 'Más abierto') : pierna ? 'Más cerrada' : 'Más cerca del cuerpo'];
  }
  get peor() { const L = Object.entries(this.total).sort((a, b) => b[1] - a[1]); return this.n > 40 && L[0][1] / this.n > .85 ? PARTES[L[0][0]][0] : ''; }
}
/** Une las pistas en un solo archivo, para poder tocarlo más lento sin que cambie el tono. */
export async function archivo(mus) {
  const total = mus.reduce((s, m) => s + m.dur, 0), sr = 32000, o = new OfflineAudioContext(2, Math.ceil(total * sr), sr); let t = 0; for (const m of mus) { if (m.buffer) { const s = o.createBufferSource(); s.buffer = m.buffer; s.connect(o.destination); s.start(t); } t += m.dur; }
  const b = await o.startRendering(), n = b.length, L = b.getChannelData(0), R = b.getChannelData(1), w = new DataView(new ArrayBuffer(44 + n * 4)), tx = (p, x) => [...x].forEach((c, i) => w.setUint8(p + i, c.charCodeAt(0))), d = new Int16Array(w.buffer, 44); tx(0, 'RIFF'); w.setUint32(4, 36 + n * 4, true); tx(8, 'WAVEfmt '); w.setUint32(16, 16, true); w.setUint16(20, 1, true); w.setUint16(22, 2, true); w.setUint32(24, sr, true); w.setUint32(28, sr * 4, true); w.setUint16(32, 4, true); w.setUint16(34, 16, true); tx(36, 'data'); w.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { d[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; d[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; } return { blob: new Blob([w], { type: 'audio/wav' }), dur: total };
}
