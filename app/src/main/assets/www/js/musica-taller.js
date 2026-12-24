// Compone y estudia canciones fuera del hilo principal para que la pantalla no se trabe.
import { componer, SR } from './musica.js';
import { RITMOS, ritmo } from './ritmos.js';
import { tempo, mejorParte, dibujo, parecido } from './tempo.js';
let moldes; const patrones = () => moldes || (moldes = RITMOS.filter(r => !['caminata', 'soft', 'pop'].includes(r.id)).map(r => { const q = componer(r.id, 16), x = q.ch[0].map((v, i) => (v + q.ch[1][i]) / 2); return { id: r.id, bpm: r.bpm, d: dibujo(x, SR, r.bpm, 0) }; }));
export function estudiar(x, sr, estilo) {
  const d0 = mejorParte(x, sr, 30), y = x.subarray(d0 * sr, Math.min(x.length, (d0 + 45) * sr)); let e = estilo, nota = null, t;
  if (!e) { // sin ninguna pista escrita: se compara tempo y dibujo rítmico con las bases de la app
    const L = patrones().map(m => { const q = tempo(y, sr, m.bpm), c = Math.abs(Math.log2(q.bpm / m.bpm)); return { id: m.id, t: q, v: q.bpm ? parecido(dibujo(y, sr, q.bpm, q.fase), m.d) * Math.exp(-c * c / (2 * .16 * .16)) : 0 }; }).sort((a, b) => b.v - a.v); if (L[0].v > .42 && L[0].t.seguro > .15) { e = L[0].id; t = L[0].t; nota = L[0].v; } }
  t = t || tempo(y, sr, (ritmo(e) || { bpm: 110 }).bpm); const ok = t.bpm && t.seguro >= .15; return { estilo: e || null, nota, bpm: ok ? t.bpm : null, seguro: t.seguro, desde: Math.round((d0 + (ok ? t.fase : 0)) * 1000) / 1000 };
}
if (typeof postMessage === 'function') globalThis.onmessage = e => { const { n, id, seg, x, sr, estilo } = e.data; try { if (x) postMessage({ n, r: estudiar(x, sr, estilo) }); else { const r = componer(id, seg); postMessage({ n, r }, r.ch.map(c => c.buffer)); } } catch (z) { postMessage({ n, error: String(z && z.stack || z) }); } };
