// Una sesión: cada cuadro se dibuja, se detecta el cuerpo sobre ese mismo cuadro y se le pone el esqueleto encima. Así quedan siempre alineados.
import { detectar, completo, esqueleto, aligerar } from './cuerpo.js';
export let ctx, salida; let mezcla;
export function audio() { if (!ctx) { ctx = new AudioContext({ latencyHint: 'interactive' }); salida = ctx.createGain(); salida.connect(ctx.destination); } if (ctx.state !== 'running') ctx.resume(); return ctx; }
const sfx = {}; export async function sonar(n, v = .5) { try { const c = audio(); sfx[n] = sfx[n] || fetch(`sfx/gen-${n}.m4a`).then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)); const s = c.createBufferSource(), g = c.createGain(); s.buffer = await sfx[n]; g.gain.value = v; s.connect(g).connect(c.destination); s.start(); } catch (e) { console.warn('sonido', n, e); } }
// ---------- música en otro hilo ----------
let W, nw = 0; const pend = {}, cache = new Map();
const taller = (datos, pasar = []) => { if (!W) { W = new Worker(new URL('./musica-taller.js', import.meta.url), { type: 'module' }); W.onmessage = e => { const { n, r, error } = e.data, p = pend[n]; delete pend[n]; if (p) error ? p[1](new Error(error)) : p[0](r); }; W.onerror = e => { for (const n in pend) { pend[n][1](new Error(e.message || 'música')); delete pend[n]; } }; } return new Promise((ok, no) => { pend[++nw] = [ok, no]; W.postMessage({ n: nw, ...datos }, pasar); }); };
export function componer(id, seg) { const k = id + seg; if (cache.has(k)) return cache.get(k); if (cache.size > 6) cache.delete(cache.keys().next().value);
  const P = taller({ id, seg }).then(r => { const b = audio().createBuffer(2, r.ch[0].length, 44100); r.ch.forEach((c, i) => b.copyToChannel(c, i)); return { ...r, ch: null, buffer: b }; }); P.catch(() => cache.delete(k)); cache.set(k, P); return P; }
/** x: audio mono; se entrega al taller (acá queda vacío). */
export const estudiar = (x, sr, estilo) => taller({ x, sr, estilo }, [x.buffer]);
export function tocar(buffer, cuando = 0, destino = salida) { const s = audio().createBufferSource(); s.buffer = buffer; s.connect(destino); s.start(cuando); return s; }
// ---------- cuadros ----------
export class Sesion {
  constructor(video, lienzo, { espejo = false, marca = '', cuadro, terminado } = {}) { Object.assign(this, { video, lienzo, espejo, marca, cuadro, terminado }); this.g = lienzo.getContext('2d', { alpha: false }); this.estela = []; this.vivo = true; this.ms = 0; this.pide(); }
  pide() { if (!this.vivo) return; const f = (t, m) => { try { this.paso(t, m || {}); } catch (e) { console.error('cuadro', e); this.fallas = (this.fallas || 0) + 1; if (this.fallas > 20) { this.vivo = false; this.terminado && this.terminado(e); return; } } this.pide(); }; this.video.requestVideoFrameCallback ? this.idc = this.video.requestVideoFrameCallback(f) : this.idr = requestAnimationFrame(t => f(t)); }
  paso(t, m) {
    const v = this.video, w = v.videoWidth, h = v.videoHeight; if (!w || !h) return; const k = Math.min(1, 1280 / Math.max(w, h)), W = Math.round(w * k / 2) * 2, H = Math.round(h * k / 2) * 2, g = this.g;
    if ((!this.grabador || this.grabador.state !== 'recording' || !this.medido) && (this.lienzo.width !== W || this.lienzo.height !== H)) { this.lienzo.width = W; this.lienzo.height = H; } this.medido = true;
    const LW = this.lienzo.width, LH = this.lienzo.height, a = performance.now(); g.save(); if (this.espejo) { g.translate(LW, 0); g.scale(-1, 1); } g.drawImage(v, 0, 0, LW, LH); g.restore();
    const p = detectar(this.lienzo, this.espejo), c = completo(p); this.ms = this.ms * .9 + (performance.now() - a) * .1; if (p && (this.vistos = (this.vistos || 0) + 1) > 14 && this.ms > 48) aligerar(); this.estela.push(p); this.tes = (this.tes || []); this.tes.push(a); while (this.tes.length && a - this.tes[0] > 420) { this.tes.shift(); this.estela.shift(); }
    this.debajo && this.debajo(g, LW, LH, p, c); // el fantasma va entre la imagen y el esqueleto
    esqueleto(g, p, LW, LH, this.estela, '#000', !c.ok && c.falta !== 'manos', this.colores);
    if (this.marca) { const z = LH * .026; g.font = `800 ${z}px Baloo`; g.textBaseline = 'top'; g.lineJoin = 'round'; g.lineWidth = z * .22; g.strokeStyle = '#0009'; g.fillStyle = '#fff'; g.strokeText(this.marca, z, z * .8); g.fillText(this.marca, z, z * .8); }
    if (this.puntos != null) { const z = LH * .05, x = LW - z * .5; g.font = `800 ${z}px Baloo`; g.textBaseline = 'bottom'; g.textAlign = 'right'; g.lineJoin = 'round'; g.lineWidth = z * .2; g.strokeStyle = '#000a'; g.fillStyle = '#ffe14d'; const n = this.puntos.toLocaleString('es-AR'); g.strokeText(n, x, LH - z * .3); g.fillText(n, x, LH - z * .3); g.textAlign = 'left'; }
    this.cuadro && this.cuadro({ t: m.captureTime || t || performance.now(), medio: m.mediaTime == null ? v.currentTime : m.mediaTime, p, c });
  }
  grabar() { // el video sale con el esqueleto y la música, sin micrófono
    if (!window.MediaRecorder) return; const s = this.lienzo.captureStream(30); mezcla = audio().createMediaStreamDestination(); this.mezcla = mezcla; const pista = mezcla.stream.getAudioTracks()[0]; if (pista) s.addTrack(pista);
    const tipo = [window.__tipoPrueba, 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=h264,opus', 'video/webm;codecs=vp9,opus', 'video/webm'].find(x => x && MediaRecorder.isTypeSupported(x));
    this.partes = []; this.grabador = new MediaRecorder(s, { mimeType: tipo, videoBitsPerSecond: 6e6, audioBitsPerSecond: 160000 }); this.grabador.ondataavailable = e => e.data.size && this.partes.push(e.data); this.grabador.onerror = e => { console.error('grabador', e.error || e); this.errGrab = true; }; return this.mezcla;
  }
  empezar() { try { this.grabador && this.grabador.start(1000); } catch (e) { console.error('grabador', e); this.grabador = null; } }
  async cortar() { const r = this.grabador; if (!r || r.state === 'inactive') return null; await new Promise(ok => { r.onstop = ok; r.stop(); setTimeout(ok, 6000); }); const b = new Blob(this.partes, { type: r.mimeType.split(';')[0] }); return b.size > 2000 ? b : null; }
  cerrar() { this.vivo = false; if (this.idc && this.video.cancelVideoFrameCallback) this.video.cancelVideoFrameCallback(this.idc); cancelAnimationFrame(this.idr); if (this.grabador && this.grabador.state !== 'inactive') try { this.grabador.stop(); } catch (_) { } }
}
