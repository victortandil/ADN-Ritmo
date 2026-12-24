// Canciones propias, ordenadas por estilo. Cuando un estilo tiene alguna, reemplaza a la base de la app.
import * as G from './guardado.js';
import * as nat from './nativo.js';
import { audio, componer, estudiar } from './sesion.js';
import { porTexto, limpio } from './estilos.js';
import { ritmo } from './ritmos.js';
const SRE = 22050, MAX = 80 * 1048576;
export async function porEstilo() { const o = {}; for (const c of (await G.canciones().catch(e => { console.error('canciones', e); return []; })).sort((a, b) => a.nombre.localeCompare(b.nombre))) (o[c.estilo] = o[c.estilo] || []).push(c); return o; }
export const modos = () => G.pref('musica') || {}; // por estilo: 'azar' (lo normal), 'base' o el id de una canción
export const ponerModo = (e, v) => G.pref('musica', { ...modos(), [e]: v });
/** Qué va a sonar en este estilo: una canción o null si toca la base. */
export function sortear(lista, estilo, distintaDe) { const L = lista || [], m = modos()[estilo] || 'azar'; if (!L.length || m === 'base') return null; const f = L.find(c => c.id === m); if (f) return f; const R = L.length > 1 ? L.filter(c => c.id !== distintaDe) : L; return R[Math.floor(Math.random() * R.length)]; }
const mono = b => { const x = new Float32Array(b.length), n = b.numberOfChannels; for (let k = 0; k < n; k++) { const c = b.getChannelData(k); for (let i = 0; i < x.length; i++) x[i] += c[i] / n; } return x; };
let ult = null; // la última canción decodificada, para no repetir el trabajo entre la vista previa y el baile
async function decodificar(c) { if (ult && ult.id === c.id) return ult.b; const b = await audio().decodeAudioData(await nat.leerCancion(c)); ult = { id: c.id, b }; return b; }
export const olvidar = () => { ult = null; };
/** Corta el pedazo que se baila, con volumen parejo y final suave. */
export async function recorte(c, seg, desde = c.desde || 0, exacto) {
  const total = c.dur || 1e9, comp = c.bpm ? 240 / c.bpm : 0; let dur = exacto ? seg : comp && seg > 9 ? Math.max(1, Math.round(seg / comp)) * comp : seg; desde = Math.max(0, Math.min(desde, total - 5)); dur = Math.min(dur, total - desde); let o, sr, n, cola;
  if (nat.leePartes(c)) { const p = await nat.parteCancion(c, desde, dur + .4), m = Math.floor(p.x.length / p.ch); sr = p.sr; dur = Math.min(dur, m / sr); n = Math.floor(dur * sr); cola = Math.max(1, Math.min(m - n, Math.floor(.35 * sr))); o = audio().createBuffer(2, n + cola, sr); for (let k = 0; k < 2; k++) { const y = o.getChannelData(k), q = Math.min(k, p.ch - 1); for (let i = 0; i < y.length && i < m; i++) y[i] = p.x[i * p.ch + q] / 32768; } }
  else { const b = await decodificar(c); sr = b.sampleRate; dur = Math.min(dur, b.duration - desde); n = Math.floor(dur * sr); cola = Math.floor(.35 * sr); const i0 = Math.floor(desde * sr); o = audio().createBuffer(2, n + cola, sr); for (let k = 0; k < 2; k++) o.copyToChannel(b.getChannelData(Math.min(k, b.numberOfChannels - 1)).subarray(i0, i0 + n + cola), k); }
  let s = 0, pico = 0; for (let k = 0; k < 2; k++) { const x = o.getChannelData(k); for (let i = 0; i < x.length; i += 3) { s += x[i] * x[i]; pico = Math.max(pico, Math.abs(x[i])); } }
  const g = Math.min(.2 / (Math.sqrt(s / (2 * (n + cola) / 3)) || 1), .97 / (pico || 1)), ent = Math.floor(.015 * sr); for (let k = 0; k < 2; k++) { const x = o.getChannelData(k); for (let i = 0; i < x.length; i++) x[i] *= g * Math.min(1, i / ent, (x.length - i) / cola); }
  return { id: c.estilo, bpm: c.bpm || null, dur, buffer: o, cancion: c.id, titulo: c.nombre, desde };
}
/** Música para un estilo: la canción elegida o, si falla, la base de la app. */
export async function pista(estilo, seg, c, avisar) { if (c) try { return await recorte(c, seg); } catch (e) { console.error('canción', c.nombre, e); avisar && avisar(`No pude abrir “${c.nombre}”. Va la base de la app`); } return componer(estilo, seg); }
/** Lee, decodifica y estudia una canción. avance(0 a 1). De las muy largas se estudia un tramo de 4 minutos. */
export async function preparar(d, estilo, avance = () => { }) {
  const m = d.ms ? {} : await nat.datosCancion(d), datos = { ...d, ...Object.fromEntries(Object.entries(m).filter(([, v]) => v)) }, txt = estilo ? null : porTexto(datos), e = estilo || (txt && txt.estilo) || null; avance(.1); let x, sr, ini = 0, dur = +datos.ms / 1000 || 0;
  if (nat.leePartes(d)) { ini = dur > 420 ? Math.floor(dur * .1) : 0; const p = await nat.parteCancion(d, ini, dur > 420 ? 240 : 420); avance(.7); const k = p.sr >= 32000 ? 2 : 1, n = Math.floor(p.x.length / p.ch / k); x = new Float32Array(n); sr = Math.round(p.sr / k); for (let i = 0; i < n; i++) { let s = 0; for (let q = i * k * p.ch; q < (i + 1) * k * p.ch; q++) s += p.x[q]; x[i] = s / (k * p.ch * 32768); } dur = dur || n / sr; }
  else { if (d.peso > MAX) throw new Error('pesa demasiado'); const b0 = await nat.leerCancion(d); avance(.3); const b = await new OfflineAudioContext(1, 1, SRE).decodeAudioData(b0); avance(.75); if (b.duration > 15 * 60) throw new Error('dura más de 15 minutos'); x = mono(b); sr = b.sampleRate; dur = b.duration; }
  if (dur < 8) throw new Error('es muy corta'); const r = await estudiar(x, sr, e); avance(1);
  return { id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, ref: d.ref || null, blob: d.blob || null, archivo: d.nombre || '', nombre: limpio(d.nombre, datos.titulo, datos.artista), estilo: e || r.estilo, por: estilo ? '' : txt ? txt.por : r.estilo ? 'suena parecido, confirmalo' : 'no lo reconocí', seguroEstilo: !!e, bpm: r.bpm, bpmAuto: r.bpm, seguro: r.seguro, desde: ini + r.desde, dur };
}
/** Tempo marcado con el dedo: mediana de los intervalos. */
export function pulsos() { let T = []; return t => { if (T.length && t - T[T.length - 1] > 2200) T = []; T.push(t); if (T.length > 16) T.shift(); if (T.length < 6) return { faltan: 6 - T.length }; const d = T.slice(1).map((v, i) => v - T[i]).sort((a, b) => a - b), m = d[d.length >> 1], ok = d.filter(v => Math.abs(v - m) < m * .2); return { bpm: Math.round(60000 / (ok.reduce((a, b) => a + b, 0) / ok.length) * 10) / 10 }; }; }
export { ritmo };
