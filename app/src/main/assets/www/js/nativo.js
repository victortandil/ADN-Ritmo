// Puente con Android; en un navegador común usa alternativas web (sirve para desarrollo).
const N = window.Nativo; export const REPO = 'victortandil/ADN-Ritmo';
export const version = N ? N.version() : '0.0.0', esApp = !!N;
const espera = {}; let seq = 1, avisoUpd = null;
let avisoVs = null; export const alVersus = f => { avisoVs = f; }; export const permisoVersus = () => pedir(id => N.vsPermiso(id));
window.__nat = (k, a, b) => { if (k === 'vs') avisoVs && avisoVs(a, b); else if (k === 'upd') avisoUpd && avisoUpd(a, b); else if (espera[a]) { const f = espera[a]; delete espera[a]; f(b); } };
const pedir = f => new Promise(r => { const id = String(seq++); espera[id] = r; f(id); });
export const despierto = on => { N && N.awake(on); };
export const girar = acostado => { N && N.girar && N.girar(acostado); };
/** Lentes del teléfono: [{id, lado, ve, zoom}] */
export const camaras = () => { try { return window.__camaras || (N && N.camaras ? JSON.parse(N.camaras()) : []); } catch (e) { console.warn('lentes', e); return []; } };
export const volumen = () => N ? N.volume() : 1;
export const camaraNegada = () => !!(N && N.cameraDenied());
export const abrirAjustes = () => N && N.openSettings();
export const compartirApp = () => N && N.shareApp();
export const equipo = () => N ? N.device() : navigator.userAgent;
export const cierre = () => N ? N.crash() : '';
export async function elegirVideo() {
  if (N) return pedir(id => N.pickType(id, 'video/*'));
  return new Promise(r => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'video/*'; i.onchange = () => r(i.files[0] ? URL.createObjectURL(i.files[0]) : null); i.oncancel = () => r(null); i.click(); });
}
/** Un modelo 3D (.glb) del teléfono. */
export async function elegirModelo() {
  if (N) { const u = await pedir(id => N.pickType(id, '*/*')); return u ? (await fetch(u + '?raw')).blob() : null; }
  return new Promise(r => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.glb'; i.onchange = () => r(i.files[0] || null); i.oncancel = () => r(null); i.click(); });
}
export const convertir = u => N ? pedir(id => N.convertVideo(id, u)) : Promise.resolve(null);
export async function guardar(blob, nombre, modo) { // modo: gallery | share
  if (!N) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return 'ok'; }
  return pedir(async id => {
    const mal = () => window.__nat('r', id, 'error'); if (!N.begin(id, nombre, blob.type.split(';')[0], modo)) return mal();
    const paso = 768 * 1024; for (let i = 0; i < blob.size; i += paso) {
      const b = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.slice(f.result.indexOf(',') + 1)); f.readAsDataURL(blob.slice(i, i + paso)); });
      if (!N.chunk(b)) return mal();
    } N.end();
  });
}
export const masNueva = (a, b) => { const x = a.replace(/^v/, '').split('.').map(Number), y = b.replace(/^v/, '').split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
export async function buscarVersion() {
  let r; try { r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' }); } catch (_) { r = { ok: false, status: 'red' }; }
  if (!r.ok) { const t = N ? await new Promise(ok => setTimeout(() => ok(N.latestTag()))) : ''; if (!t) throw new Error(r.status); return masNueva(t, version) ? { v: t.replace(/^v/, ''), url: `https://github.com/${REPO}/releases/download/${t}/ADN-Ritmo.apk`, notas: '' } : null; }
  const j = await r.json(), a = (j.assets || []).find(x => x.name.endsWith('.apk')); return a && masNueva(j.tag_name, version) ? { v: j.tag_name.replace(/^v/, ''), url: a.browser_download_url, notas: j.body || '' } : null;
}
export function instalar(url, cb) { avisoUpd = cb; N ? N.install(url) : cb('error', 'Solo disponible en la app'); }

// ---------- canciones: en el teléfono se guarda una referencia al archivo; en un navegador, el archivo mismo ----------
const delNavegador = (carpeta) => new Promise(r => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.accept = 'audio/*'; if (carpeta) i.webkitdirectory = true; i.onchange = () => r([...i.files].filter(f => f.type.startsWith('audio/') || /\.(mp3|m4a|aac|ogg|opus|flac|wav)$/i.test(f.name)).map(f => ({ blob: f, nombre: f.name, peso: f.size, carpeta: (f.webkitRelativePath || '').split('/').slice(0, -1).join('/') }))); i.oncancel = () => r(null); i.click(); });
export async function elegirCanciones(carpeta) { if (!N) return delNavegador(carpeta); const t = await pedir(id => carpeta ? N.pickFolder(id) : N.pickSongs(id)); return t ? JSON.parse(t) : null; }
export async function datosCancion(c) { if (!N || !c.ref) return {}; try { return JSON.parse(await pedir(id => N.songInfo(id, c.ref))); } catch (_) { return {}; } }
export async function leerCancion(c) { if (c.blob) return c.blob.arrayBuffer(); const u = N ? N.openSong(c.ref) : ''; if (!u) throw new Error('la canción ya no está en el teléfono'); const r = await fetch(u + '?raw'); if (!r.ok) throw new Error('no se pudo leer la canción'); return r.arrayBuffer(); }
/** Música de todo el teléfono: lista, 'negado' o null si no se puede (navegador). */
export async function todaLaMusica() { if (!N || !N.allSongs) return null; const t = await pedir(id => N.allSongs(id)); return t === 'negado' ? t : JSON.parse(t); }
export const leePartes = c => !!(N && N.pcm && c.ref);
/** Decodifica en el teléfono solo una parte. Devuelve { x: Int16Array intercalado, sr, ch } */
export async function parteCancion(c, desde, dur) { const r = await pedir(id => N.pcm(id, c.ref, desde * 1000, dur * 1000)); if (r.startsWith('error:')) throw new Error(r.slice(6)); const [u, sr, ch] = r.split(' '), b = await (await fetch(u)).arrayBuffer(); return { x: new Int16Array(b), sr: +sr, ch: +ch }; }
