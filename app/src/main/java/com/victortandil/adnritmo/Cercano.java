package com.victortandil.adnritmo;

import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.util.Log;

import com.google.android.gms.nearby.Nearby;
import com.google.android.gms.nearby.connection.AdvertisingOptions;
import com.google.android.gms.nearby.connection.ConnectionInfo;
import com.google.android.gms.nearby.connection.ConnectionLifecycleCallback;
import com.google.android.gms.nearby.connection.ConnectionResolution;
import com.google.android.gms.nearby.connection.ConnectionsClient;
import com.google.android.gms.nearby.connection.ConnectionsStatusCodes;
import com.google.android.gms.nearby.connection.DiscoveredEndpointInfo;
import com.google.android.gms.nearby.connection.DiscoveryOptions;
import com.google.android.gms.nearby.connection.EndpointDiscoveryCallback;
import com.google.android.gms.nearby.connection.Payload;
import com.google.android.gms.nearby.connection.PayloadCallback;
import com.google.android.gms.nearby.connection.PayloadTransferUpdate;
import com.google.android.gms.nearby.connection.Strategy;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Enlace directo entre dos teléfonos para el modo versus. Google Nearby arma la conexión (Bluetooth para encontrarse, Wi‑Fi para los datos). */
final class Cercano {
    private static final String SERVICIO = "com.victortandil.adnritmo.versus";
    private final MainActivity m; private final ConnectionsClient c;
    private volatile String otro, pendiente, nombreOtro; private String yo = "Jugador";
    private final Map<Long, Payload> entran = new ConcurrentHashMap<>(); private final Map<Long, File> salen = new ConcurrentHashMap<>(); private final Map<Long, Integer> pct = new ConcurrentHashMap<>();

    Cercano(MainActivity m) { this.m = m; c = Nearby.getConnectionsClient(m); }
    private void di(String tipo, Object... kv) { try { JSONObject o = new JSONObject(); for (int i = 0; i + 1 < kv.length; i += 2) o.put(String.valueOf(kv[i]), kv[i + 1]); m.js("vs", tipo, o.toString()); } catch (Exception e) { Log.e("ADNRitmo", "versus", e); } }
    private void falla(Exception e) { Log.e("ADNRitmo", "versus", e); int k = e instanceof com.google.android.gms.common.api.ApiException ? ((com.google.android.gms.common.api.ApiException) e).getStatusCode() : 0; di("error", "codigo", k, "texto", String.valueOf(e.getMessage())); }

    void crear(String n) { yo = n; cerrar(); c.startAdvertising(yo, SERVICIO, vida, new AdvertisingOptions.Builder().setStrategy(Strategy.P2P_POINT_TO_POINT).build()).addOnSuccessListener(x -> di("abierta")).addOnFailureListener(this::falla); }
    void buscar(String n) {
        yo = n; cerrar();
        c.startDiscovery(SERVICIO, new EndpointDiscoveryCallback() {
            @Override public void onEndpointFound(String id, DiscoveredEndpointInfo i) { if (SERVICIO.equals(i.getServiceId())) di("encontrado", "id", id, "nombre", i.getEndpointName()); }
            @Override public void onEndpointLost(String id) { di("perdido", "id", id); }
        }, new DiscoveryOptions.Builder().setStrategy(Strategy.P2P_POINT_TO_POINT).build()).addOnSuccessListener(x -> di("buscando")).addOnFailureListener(this::falla);
    }
    void conectar(String id) { c.requestConnection(yo, id, vida).addOnFailureListener(this::falla); }
    void aceptar(boolean si) { String p = pendiente; if (p == null) return; if (si) c.acceptConnection(p, datos).addOnFailureListener(this::falla); else c.rejectConnection(p); }
    void enviar(String t) { String o = otro; if (o != null) c.sendPayload(o, Payload.fromBytes(t.getBytes(StandardCharsets.UTF_8))); }
    void archivo(File f) throws Exception { String o = otro; if (o == null) throw new Exception("sin conexión"); Payload p = Payload.fromFile(f); salen.put(p.getId(), f); c.sendPayload(o, p).addOnFailureListener(this::falla); }
    void cerrar() { c.stopAdvertising(); c.stopDiscovery(); c.stopAllEndpoints(); otro = pendiente = null; entran.clear(); for (File f : salen.values()) f.delete(); salen.clear(); }

    private final ConnectionLifecycleCallback vida = new ConnectionLifecycleCallback() {
        @Override public void onConnectionInitiated(String id, ConnectionInfo i) { if (otro != null) { c.rejectConnection(id); return; } pendiente = id; nombreOtro = i.getEndpointName(); di("codigo", "codigo", i.getAuthenticationDigits(), "nombre", nombreOtro); }
        @Override public void onConnectionResult(String id, ConnectionResolution r) {
            int k = r.getStatus().getStatusCode();
            if (k == ConnectionsStatusCodes.STATUS_OK) { otro = id; pendiente = null; c.stopAdvertising(); c.stopDiscovery(); di("conectado", "nombre", nombreOtro); }
            else { pendiente = null; di(k == ConnectionsStatusCodes.STATUS_CONNECTION_REJECTED ? "rechazado" : "error", "codigo", k, "texto", String.valueOf(r.getStatus().getStatusMessage())); }
        }
        @Override public void onDisconnected(String id) { if (id.equals(otro)) { otro = null; di("cortado"); } }
    };
    private final PayloadCallback datos = new PayloadCallback() {
        @Override public void onPayloadReceived(String id, Payload p) { if (!id.equals(otro) && !id.equals(pendiente)) return; if (p.getType() == Payload.Type.BYTES && p.asBytes() != null) m.js("vs", "msg", new String(p.asBytes(), StandardCharsets.UTF_8)); else if (p.getType() == Payload.Type.FILE) entran.put(p.getId(), p); }
        @Override public void onPayloadTransferUpdate(String id, PayloadTransferUpdate u) {
            long k = u.getPayloadId(); boolean entra = entran.containsKey(k), sale = salen.containsKey(k); if (!entra && !sale) return;
            if (u.getStatus() == PayloadTransferUpdate.Status.IN_PROGRESS) { int q = u.getTotalBytes() > 0 ? (int) (u.getBytesTransferred() * 100 / u.getTotalBytes()) : 0; Integer a = pct.put(k, q); if (a == null || a != q) di("avance", "pct", q, "entra", entra); return; }
            pct.remove(k); File f = salen.remove(k); if (f != null) f.delete(); Payload p = entran.remove(k);
            if (u.getStatus() != PayloadTransferUpdate.Status.SUCCESS) { di("copia", "ok", false, "entra", entra); return; }
            if (p == null) { di("copia", "ok", true, "entra", false); return; }
            m.enFondo(() -> { try { File d = File.createTempFile("versus", ".adn", m.getCacheDir()); ParcelFileDescriptor pf = p.asFile().asParcelFileDescriptor(); try (InputStream in = new FileInputStream(pf.getFileDescriptor()); OutputStream o = new FileOutputStream(d)) { byte[] b = new byte[1 << 16]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n); } Uri original = p.asFile().asUri(); if (original != null) try { m.getContentResolver().delete(original, null, null); } catch (Exception ignored) { } di("copia", "ok", true, "entra", true, "url", m.exponer(Uri.fromFile(d))); } catch (Exception e) { Log.e("ADNRitmo", "copia", e); di("copia", "ok", false, "entra", true); } });
        }
    };
}
