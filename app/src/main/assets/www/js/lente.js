// Abre la cámara con la lente que más ve, para que no haga falta alejarse tanto.
import { camaras } from './nativo.js';
const memoria = {}, fallo = {}; export const usada = { texto: 'todavía no se abrió' };
const numero = d => { const m = /camera2?\s*(\d+)/i.exec(d.label || ''); return m ? m[1] : null; };
/** La lente más amplia de un lado. Si dos ven casi lo mismo, la principal, que es la de menor número. */
export function masAmplia(L, lado) { const l = L.filter(c => c.lado === lado && c.ve > 20 && c.ve < 175).sort((a, b) => a.id - b.id); return l.length ? l.reduce((m, c) => c.ve > m.ve + 2 ? c : m) : null; }
const cerrar = f => f && f.getTracks().forEach(t => t.stop());
/** lado: 'user' o 'environment'. amplia: buscar la lente más abierta. completo: la imagen entera del sensor (4:3) en vez de la recortada a 16:9. */
export async function abrirLente(lado, amplia, completo) {
  const pedir = x => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...x, width: { ideal: 1280 }, height: { ideal: completo ? 960 : 720 }, frameRate: { ideal: 30 } } }), comun = () => pedir({ facingMode: lado }), L = amplia && !fallo[lado] ? camaras() : [], mejor = masAmplia(L, lado); let f = null, ok = false;
  if (mejor && memoria[lado]) try { f = await pedir({ deviceId: { exact: memoria[lado] } }); ok = true; } catch (e) { if (e.name === 'NotAllowedError') throw e; delete memoria[lado]; }
  if (!f) { f = await comun(); // los nombres de las cámaras recién se conocen con el permiso dado
    if (mejor) { const D = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'), d = D.find(x => numero(x) === String(mejor.id)); if (d) { memoria[lado] = d.deviceId; if (f.getVideoTracks()[0].getSettings().deviceId === d.deviceId) ok = true; else { cerrar(f); f = null; try { f = await pedir({ deviceId: { exact: d.deviceId } }); ok = true; } catch (e) { console.warn('lente amplia', e); delete memoria[lado]; fallo[lado] = true; // no se insiste hasta volver a abrir la app
        f = await comun(); } } } } }
  const t = f.getVideoTracks()[0]; let z = ''; if (amplia) try { const c = t.getCapabilities ? t.getCapabilities().zoom : null, s = t.getSettings().zoom; if (c && c.min < (s || 1)) { await t.applyConstraints({ advanced: [{ zoom: c.min }] }); z = `, zoom ${c.min}`; } } catch (e) { console.warn('zoom', e); }
  const s = t.getSettings(); usada.texto = `${lado === 'user' ? 'frontal' : 'trasera'} ${ok && mejor ? `${mejor.id}, ve ${mejor.ve}°` : 'común'}${z}, ${s.width}x${s.height}`; return f;
}
export const resumen = () => `Cámara usada: ${usada.texto}\nLentes: ${camaras().map(c => `${c.id} ${c.lado === 'user' ? 'frontal' : c.lado === 'environment' ? 'trasera' : 'otra'} ${c.ve}° (zoom desde ${c.zoom})`).join(', ') || 'sin datos'}`;
