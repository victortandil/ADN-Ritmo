// Bailarines 3D opcionales: pasan los movimientos (33 puntos en 2D) al esqueleto de un personaje. Se carga solo si se elige uno.
import { WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, Group, Vector3, Quaternion, Box3, SRGBColorSpace, GLTFLoader, MeshoptDecoder } from '../lib/tres.js';
const H = { cadera: 'Hips', col0: 'Spine', cuello: 'Neck', cabeza: 'Head' }; for (const [l, L] of [['i', 'Left'], ['d', 'Right']]) for (const [k, n] of [['Brazo', 'Arm'], ['Ante', 'ForeArm'], ['Mano', 'Hand'], ['Muslo', 'UpLeg'], ['Pierna', 'Leg'], ['Pie', 'Foot'], ['Punta', 'ToeBase']]) H[l + k] = L + n;
const LADOS = [['i', 11, 13, 15, 23, 25, 27], ['d', 12, 14, 16, 24, 26, 28]], Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), lim = (v, m) => Math.max(-m, Math.min(m, v)), pos = h => h.getWorldPosition(new Vector3()), gir = h => h.getWorldQuaternion(new Quaternion());
const ALTO = .67, PISO = .87; // en la caja cuadrada que usa la portada: cuánto mide y dónde pisa
let R = null; // un solo contexto WebGL para toda la app
const lienzo3d = () => { if (R) return R; const r = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' }); r.outputColorSpace = SRGBColorSpace; r.setClearColor(0, 0); r.setPixelRatio(1); r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); if (R === r) R = null; r.perdido = true; }); return R = r; };
export class Personaje {
  static async cargar(url) { const r = lienzo3d(), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url); return new Personaje(g, r); }
  constructor(gltf, r) {
    this.r = r; const o = this.o = gltf.scene, L = [], b = this.b = {}; o.traverse(x => { if (x.isBone) L.push(x); if (x.isMesh) x.frustumCulled = false; }); for (const k in H) { b[k] = L.find(x => x.name.replace(/^mixamorig[:_]?/i, '') === H[k]); if (!b[k] && !/col0|cuello|Punta/.test(k)) throw new Error('al personaje le falta ' + H[k]); }
    this.q0 = L.map(x => [x, x.quaternion.clone()]); this.reposo = new Map(this.q0); this.g = new Group(); this.g.add(o); this.g.updateMatrixWorld(true); this.pies = ['i', 'd'].map(l => gir(b[l + 'Pie'])); const c = new Box3().setFromObject(o, true), alto = c.max.y - c.min.y;
    this.suelas = ['iPie', 'dPie', 'iPunta', 'dPunta'].filter(k => b[k]); this.suela = (Math.min(...this.suelas.map(k => pos(b[k]).y)) - c.min.y) / alto; this.k = 1 / alto; this.g.scale.setScalar(this.k);
    this.s = new Scene(); this.s.add(this.g, new HemisphereLight(0xffffff, 0x8899bb, 2.5)); const d = new DirectionalLight(0xffffff, 2.4); d.position.set(1, 2, 3); this.s.add(d); this.cam = new PerspectiveCamera(20, 1, .1, 50); this.ancho = .28; this.fr = new Vector3(0, 0, 1); this.calidad = 1; this.tiempos = [];
  }
  gira(h, eje, a) { const p = gir(h.parent), n = new Quaternion().setFromAxisAngle(eje, a).multiply(gir(h)); h.quaternion.copy(p.invert().multiply(n)); h.updateMatrixWorld(true); }
  apunta(h, hijo, D) { const p = gir(h.parent), q = gir(h), a = pos(hijo).sub(pos(h)).normalize(), n = new Quaternion().setFromUnitVectors(a, D).multiply(q); h.quaternion.copy(p.invert().multiply(n)); h.updateMatrixWorld(true); }
  /** p: puntos con x a la derecha e y hacia abajo; S: cuánto mide de hombros a tobillos en esas unidades. */
  posar(p, S) {
    const b = this.b, q = i => p[i], X = i => q(i)[0] / S, V = i => q(i)[1] / S, u = (X(11) - X(12)); this.ancho = Math.max(.24, Math.min(.42, Math.max(this.ancho * .9995, Math.abs(u))));
    // hacia dónde mira: los hombros se angostan al girar y la nariz dice para qué lado
    const c = lim(u / this.ancho / .88, 1), nariz = X(0) - (X(7) + X(8)) / 2, meta = new Vector3(Math.sqrt(1 - c * c) * (nariz < 0 ? -1 : 1), 0, c); if (this.fr.dot(meta) < -.8) meta.x += .5 * (this.fr.x < 0 ? -1 : 1); this.fr.lerp(meta, .14); if (this.fr.length() < .05) this.fr.copy(meta); this.fr.normalize(); const F = this.fr, yaw = Math.atan2(F.x, F.z), ad = lim(F.z * 3, 1), lad = lim(F.x * 3, 1) * .5;
    const v = (i, j, L, s) => { const x = X(j) - X(i), y = V(i) - V(j), l = Math.hypot(x, y); return new Vector3(x, y, s * Math.sqrt(Math.max(0, L * L - l * l))).normalize(); };
    for (const [h, r] of this.q0) h.quaternion.copy(r); this.g.position.set(0, 0, 0); this.g.updateMatrixWorld(true);
    const tr = lim(Math.atan2(-(X(11) + X(12) - X(23) - X(24)), V(23) + V(24) - V(11) - V(12)), 1.3), dc = X(23) - X(24), ca = lim(Math.abs(dc) > .06 ? Math.atan((V(24) - V(23)) / dc) : 0, .45), cad = ca * .7 + tr * .3;
    this.gira(b.cadera, Y, yaw); this.gira(b.cadera, Z, cad); if (b.col0) this.gira(b.col0, Z, tr - cad); const doble = ad || lad || 1;
    LADOS.forEach(([l, s, co, m, d, r, t], i) => {
      this.apunta(b[l + 'Brazo'], b[l + 'Ante'], v(s, co, .2, .5 * doble)); this.apunta(b[l + 'Ante'], b[l + 'Mano'], v(co, m, .19, doble)); this.apunta(b[l + 'Muslo'], b[l + 'Pierna'], v(d, r, .29, doble)); this.apunta(b[l + 'Pierna'], b[l + 'Pie'], v(r, t, .29, -doble));
      const pie = b[l + 'Pie'], plano = new Quaternion().setFromAxisAngle(Y, yaw).multiply(this.pies[i]), n = gir(pie).slerp(plano, .75); pie.quaternion.copy(gir(pie.parent).invert().multiply(n)); pie.updateMatrixWorld(true); });
    if (b.cuello) this.gira(b.cuello, Z, lim(Math.atan2((X(11) + X(12)) / 2 - X(0), (V(11) + V(12)) / 2 - V(0)) - tr, .5) * .6);
    this.g.position.set(0, 0, 0); this.g.updateMatrixWorld(true); return Math.min(...this.suelas.map(k => pos(b[k]).y)) - this.suela;
  }
  /** Dibuja en la caja (ox, oy, q, q) de g. Devuelve dónde quedaron manos y pies, para la estela. */
  dibujar(g, p, S, ox, oy, q) {
    if (this.r.perdido) throw new Error('se perdió el contexto 3D'); const t0 = performance.now(), W = g.canvas.width, A = g.canvas.height, r = this.r, w = Math.round(W * this.calidad), a = Math.round(A * this.calidad); if (r.domElement.width !== w || r.domElement.height !== a) r.setSize(w, a, false);
    const base = this.posar(p, S), u = ALTO * q, salto = Math.max(0, PISO - Math.max(p[27][1], p[28][1]) - .02) / S * .8, cx = ((p[23][0] + p[24][0]) / 2 - .5) / ALTO; this.g.position.x += cx - pos(this.b.cadera).x; this.g.position.y = -base + Math.min(.35, salto); this.g.updateMatrixWorld(true);
    const alto = A / u, D = alto / 2 / Math.tan(Math.PI / 18), my = (oy + PISO * q - A / 2) / u, mx = (W / 2 - ox - q / 2) / u; this.cam.aspect = W / A; this.cam.position.set(mx, my, D); this.cam.lookAt(mx, my, 0); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    g.save(); g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(ox + q / 2 + cx * u, oy + PISO * q, u * .2, u * .035, 0, 0, 7); g.fill(); g.restore();
    r.render(this.s, this.cam); const m = {}; for (const [i, k] of [[15, 'iMano'], [16, 'dMano'], [27, 'iPie'], [28, 'dPie']]) { const v = pos(this.b[k]).project(this.cam); m[i] = [(v.x + 1) / 2 * W, (1 - v.y) / 2 * A]; }
    this.lista = () => g.drawImage(r.domElement, 0, 0, W, A); this.medir(t0); return m;
  }
  medir(t) { const T = this.tiempos; T.push(t); if (T.length < 60) return; const d = T.slice(1).map((x, i) => x - T[i]).sort((a, b) => a - b)[29]; T.length = 0; if (d > 38 && this.calidad > .5) this.calidad = Math.max(.5, this.calidad - .25); } // si el teléfono no llega, baja la resolución
  soltar() { this.o.traverse(x => { if (x.isMesh) { x.geometry.dispose(); for (const k in x.material) x.material[k] && x.material[k].isTexture && x.material[k].dispose(); x.material.dispose(); if (x.skeleton) x.skeleton.dispose(); } }); if (this.r === R) this.r.setSize(1, 1, false); }
}
