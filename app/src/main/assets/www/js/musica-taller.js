// Compone fuera del hilo principal para que la pantalla no se trabe.
import { componer } from './musica.js';
onmessage = e => { const { n, id, seg } = e.data; try { const r = componer(id, seg); postMessage({ n, r }, r.ch.map(c => c.buffer)); } catch (x) { postMessage({ n, error: String(x && x.stack || x) }); } };
