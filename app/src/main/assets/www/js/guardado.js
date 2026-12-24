// Los sellos y sus videos viven solo en el teléfono.
let db; const abrir = () => db || (db = new Promise((ok, no) => { const r = indexedDB.open('adnritmo', 1); r.onupgradeneeded = () => { r.result.createObjectStore('sellos', { keyPath: 'id' }); r.result.createObjectStore('videos'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
const op = async (t, modo, f) => { const d = await abrir(); return new Promise((ok, no) => { const x = d.transaction(t, modo), q = f(x.objectStore(t)); x.oncomplete = () => ok(q && q.result); x.onerror = x.onabort = () => no(x.error || new Error('sin espacio')); }); };
export const todos = async () => (await op('sellos', 'readonly', s => s.getAll())).sort((a, b) => b.id - a.id);
export const poner = s => op('sellos', 'readwrite', o => o.put(s));
export const ponerVideo = (id, b) => op('videos', 'readwrite', o => o.put(b, id));
export const video = id => op('videos', 'readonly', o => o.get(id));
export const borrar = async id => { await op('sellos', 'readwrite', o => o.delete(id)); await op('videos', 'readwrite', o => o.delete(id)); };
export const pref = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('adn.' + k)); localStorage.setItem('adn.' + k, JSON.stringify(v)); } catch (_) { } return null; };
