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
  const b = await decodificar(c), sr = b.sampleRate, comp = c.bpm ? 240 / c.bpm : 0; let dur = exacto ? seg : comp && seg > 9 ? Math.max(1, Math.round(seg / comp)) * comp : seg; desde = Math.max(0, Math.min(desde, b.duration - 5)); dur = Math.min(dur, b.duration - desde);
  const i0 = Math.floor(desde * sr), n = Math.floor(dur * sr), cola = Math.floor(.35 * sr), o = audio().createBuffer(2, n + cola, sr); let s = 0, pico = 0; for (let k = 0; k < 2; k++) { const x = b.getChannelData(Math.min(k, b.numberOfChannels - 1)).subarray(i0, i0 + n + cola); o.copyToChannel(x, k); for (let i = 0; i < x.length; i += 3) { s += x[i] * x[i]; pico = Math.max(pico, Math.abs(x[i])); } }
  const g = Math.min(.2 / (Math.sqrt(s / (2 * (n + cola) / 3)) || 1), .97 / (pico || 1)), ent = Math.floor(.015 * sr); for (let k = 0; k < 2; k++) { const x = o.getChannelData(k); for (let i = 0; i < x.length; i++) x[i] *= g * Math.min(1, i / ent, (x.length - i) / cola); }
  return { id: c.estilo, bpm: c.bpm || null, dur, buffer: o, cancion: c.id, titulo: c.nombre, desde };
}
/** Música para un estilo: la canción elegida o, si falla, la base de la app. */
export async function pista(estilo, seg, c, avisar) { if (c) try { return await recorte(c, seg); } catch (e) { console.error('canción', c.nombre, e); avisar && avisar(`No pude abrir “${c.nombre}”. Va la base de la app`); } return componer(estilo, seg); }
/** Lee, decodifica y estudia una canción. avance(0 a 1) */
export async function preparar(d, estilo, avance = () => { }) {
  if (d.peso > MAX) throw new Error('pesa demasiado'); const m = await nat.datosCancion(d); if (+m.ms > 15 * 60000) throw new Error('dura más de 15 minutos'); avance(.1); const datos = { ...d, ...m }, txt = estilo ? null : porTexto(datos), b0 = await nat.leerCancion(d); avance(.3);
  const oc = new OfflineAudioContext(1, 1, SRE), b = await oc.decodeAudioData(b0); avance(.75); if (b.duration < 8) throw new Error('es muy corta'); if (b.duration > 15 * 60) throw new Error('dura más de 15 minutos');
  const e = estilo || (txt && txt.estilo) || null, r = await estudiar(mono(b), b.sampleRate, e); avance(1);
  return { id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, ref: d.ref || null, blob: d.blob || null, archivo: d.nombre || '', nombre: limpio(d.nombre, m.titulo, m.artista), estilo: e || r.estilo, por: estilo ? '' : txt ? txt.por : r.estilo ? 'suena parecido, confirmalo' : 'no lo reconocí', seguroEstilo: !!e, bpm: r.bpm, bpmAuto: r.bpm, seguro: r.seguro, desde: r.desde, dur: b.duration };
}
/** Tempo marcado con el dedo: mediana de los intervalos. */
export function pulsos() { let T = []; return t => { if (T.length && t - T[T.length - 1] > 2200) T = []; T.push(t); if (T.length > 16) T.shift(); if (T.length < 6) return { faltan: 6 - T.length }; const d = T.slice(1).map((v, i) => v - T[i]).sort((a, b) => a - b), m = d[d.length >> 1], ok = d.filter(v => Math.abs(v - m) < m * .2); return { bpm: Math.round(60000 / (ok.reduce((a, b) => a + b, 0) / ok.length) * 10) / 10 }; }; }
export { ritmo };
