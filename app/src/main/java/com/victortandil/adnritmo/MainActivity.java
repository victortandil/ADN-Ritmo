package com.victortandil.adnritmo;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.util.Log;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Contenedor nativo: sirve la app desde los assets y le da cámara, videos, guardado, compartir y actualización. */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net", BASE = "https://" + HOST + "/";
    static final String RELEASES = "https://github.com/victortandil/adn-ritmo/releases/download/";
    static final int PICK = 1, SOURCES = 3, CAM = 5, SONGS = 6, FOLDER = 7, AUDIO = 8, VERSUS = 9, FONDO = Color.rgb(0x0F, 0x17, 0x38);
    static volatile MainActivity current;

    private WebView web;
    private FrameLayout root;
    private final Map<String, Uri> media = new ConcurrentHashMap<>();
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private volatile String pickId, updateUrl;
    private volatile Job job; private volatile String audioId, versusId; private Cercano cercano;
    private final Map<String, byte[]> blobs = new ConcurrentHashMap<>();
    private PermissionRequest camReq;
    private boolean ready;

    private static class Job { String id, name, mime, mode; File file; OutputStream out; }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        current = this;
        final Thread.UncaughtExceptionHandler prev = Thread.getDefaultUncaughtExceptionHandler();
        if (!(prev instanceof Crash)) Thread.setDefaultUncaughtExceptionHandler(new Crash(prev, new File(getFilesDir(), "cierre.txt")));
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        root = new FrameLayout(this);
        root.setBackgroundColor(FONDO);
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        else root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        root.setOnApplyWindowInsetsListener((v, in) -> { insets(in); return in; });
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
        clearTemp();
        createWeb();
    }

    private static final class Crash implements Thread.UncaughtExceptionHandler {
        private final Thread.UncaughtExceptionHandler prev; private final File f;
        Crash(Thread.UncaughtExceptionHandler p, File f) { prev = p; this.f = f; }
        @Override public void uncaughtException(Thread t, Throwable e) { try (FileOutputStream o = new FileOutputStream(f)) { o.write((System.currentTimeMillis() + "\n" + e + "\n" + Log.getStackTraceString(e)).getBytes("UTF-8")); } catch (Throwable ignored) { } if (prev != null) prev.uncaughtException(t, e); }
    }

    private void createWeb() {
        ready = false;
        web = new WebView(this);
        web.setBackgroundColor(FONDO);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100); s.setSupportZoom(false); s.setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new Bridge(), "Nativo");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) { Log.i("ADNRitmo", m.messageLevel() + " " + m.message() + " @" + m.sourceId() + ":" + m.lineNumber()); return true; }
            @Override public void onPermissionRequest(PermissionRequest r) { runOnUiThread(() -> camera(r)); }
        });
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        web.loadUrl(BASE + "index.html");
    }

    /** La página solo puede pedir la cámara; el micrófono no se usa nunca. */
    private void camera(PermissionRequest r) {
        boolean ok = HOST.equals(r.getOrigin().getHost()) && r.getResources().length == 1 && PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r.getResources()[0]);
        if (!ok) { r.deny(); return; }
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) { r.grant(r.getResources()); return; }
        if (camReq != null) camReq.deny();
        camReq = r; requestPermissions(new String[] { Manifest.permission.CAMERA }, CAM);
    }
    @Override public void onRequestPermissionsResult(int q, String[] p, int[] g) {
        if (q == AUDIO) { String id = audioId; audioId = null; if (id != null) { if (g.length > 0 && g[0] == PackageManager.PERMISSION_GRANTED) io.execute(() -> library(id)); else js("r", id, "negado"); } return; }
        if (q == VERSUS) { String id = versusId; versusId = null; boolean ok = g.length > 0; for (int x : g) ok &= x == PackageManager.PERMISSION_GRANTED; if (id != null) js("r", id, ok ? "ok" : "negado"); return; }
        if (q != CAM || camReq == null) return;
        PermissionRequest r = camReq; camReq = null;
        if (g.length > 0 && g[0] == PackageManager.PERMISSION_GRANTED) r.grant(r.getResources()); else r.deny();
    }

    private void insets(WindowInsets in) {
        int top, bot, ime = 0, l, r;
        if (Build.VERSION.SDK_INT >= 30) {
            android.graphics.Insets a = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            top = a.top; bot = a.bottom; l = a.left; r = a.right; ime = in.getInsets(WindowInsets.Type.ime()).bottom;
        } else { top = in.getSystemWindowInsetTop(); bot = in.getSystemWindowInsetBottom(); l = in.getSystemWindowInsetLeft(); r = in.getSystemWindowInsetRight(); if (bot > 200 * getResources().getDisplayMetrics().density) { ime = bot; bot = 0; } }
        root.setPadding(l, 0, r, ime);
        if (!ready) return;
        float d = getResources().getDisplayMetrics().density;
        web.evaluateJavascript("document.documentElement.style.setProperty('--st','" + (top / d) + "px');document.documentElement.style.setProperty('--sb','" + (ime > 0 ? 0 : bot / d) + "px');dispatchEvent(new Event('resize'))", null);
    }

    private String expose(Uri u) { String k = UUID.randomUUID().toString(); media.put(k, u); return BASE + "media/" + k; }

    String exponer(Uri u) { return expose(u); }
    void enFondo(Runnable r) { io.execute(r); }
    private Cercano cercano() { if (cercano == null) cercano = new Cercano(this); return cercano; }

    void js(String kind, String a, String b) {
        String c = "window.__nat&&__nat(" + JSONObject.quote(kind) + "," + JSONObject.quote(a) + "," + (b == null ? "null" : JSONObject.quote(b)) + ")";
        runOnUiThread(() -> { if (web != null) web.evaluateJavascript(c, null); });
    }

    private void back() { if (!ready) { moveTaskToBack(true); return; } web.evaluateJavascript("window.__back?__back():false", r -> { if (!"true".equals(r)) moveTaskToBack(true); }); }
    @Override public void onBackPressed() { back(); }
    @Override protected void onPause() { super.onPause(); if (web != null) { web.evaluateJavascript("window.__pausa&&__pausa()", null); web.onPause(); } }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onDestroy() { if (cercano != null) cercano.cerrar(); if (current == this) current = null; if (web != null) { root.removeAllViews(); web.destroy(); web = null; } io.shutdown(); super.onDestroy(); }

    // ---------- archivos de la app ----------
    private class Client extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
        @Override public void onPageFinished(WebView v, String url) { ready = true; root.requestApplyInsets(); }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            try (FileOutputStream o = new FileOutputStream(new File(getFilesDir(), "cierre.txt"))) { o.write((System.currentTimeMillis() + "\nAndroid cerró el motor de la app" + (d.didCrash() ? " por una falla" : " por falta de memoria") + "\n").getBytes("UTF-8")); } catch (IOException ignored) { }
            root.removeAllViews(); v.destroy(); createWeb(); return true;
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            // la app no se conecta con nadie más que GitHub (versiones nuevas); la librería de detección intenta mandar estadísticas y acá se frenan
            if (!HOST.equals(u.getHost())) return "api.github.com".equals(u.getHost()) || "blob".equals(u.getScheme()) || "data".equals(u.getScheme()) ? null : new WebResourceResponse("text/plain", "utf-8", 403, "Bloqueado", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
            String p = u.getPath() == null ? "" : u.getPath().substring(1);
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-store");
            try {
                if (p.startsWith("pcm/")) { byte[] b = blobs.remove(p.substring(4)); if (b == null) throw new IOException("sin datos"); return new WebResourceResponse("application/octet-stream", null, 200, "OK", h, new ByteArrayInputStream(b)); }
                if (p.startsWith("media/")) { Uri m = media.get(p.substring(6)); if (m == null) throw new IOException("sin permiso"); if ("raw".equals(u.getQuery())) return new WebResourceResponse("application/octet-stream", null, 200, "OK", h, getContentResolver().openInputStream(m)); return ranged(m, r, h); }
                if (p.contains("..")) throw new IOException(p);
                return new WebResourceResponse(mime(p), p.matches(".*\\.(html|js|mjs|css|svg)") ? "utf-8" : null, 200, "OK", h, getAssets().open("www/" + p));
            } catch (Exception e) {
                Log.w("ADNRitmo", "404 " + p, e);
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
            }
        }
    }

    private static String mime(String p) {
        switch (p.substring(p.lastIndexOf('.') + 1)) {
            case "html": return "text/html"; case "js": case "mjs": return "text/javascript"; case "css": return "text/css"; case "wasm": return "application/wasm";
            case "woff2": return "font/woff2"; case "jpg": return "image/jpeg"; case "png": return "image/png"; case "webp": return "image/webp"; case "svg": return "image/svg+xml"; case "json": return "application/json"; case "m4a": return "audio/mp4"; case "mp4": return "video/mp4"; default: return "application/octet-stream";
        }
    }

    private void clearTemp() { File[] l = getCacheDir().listFiles((d, n) -> n.startsWith("salida") || n.startsWith("versus")); if (l != null) for (File f : l) { File[] q = f.listFiles(); if (q != null) for (File x : q) x.delete(); f.delete(); } }

    // ---------- puente ----------
    private class Bridge {
        @JavascriptInterface public String version() { return BuildConfig.VERSION_NAME; }
        @JavascriptInterface public String device() { android.content.pm.PackageInfo w = WebView.getCurrentWebViewPackage(); return Build.MANUFACTURER + " " + Build.MODEL + ", Android " + Build.VERSION.RELEASE + ", WebView " + (w == null ? "?" : w.versionName); }
        @JavascriptInterface public String crash() { File f = new File(getFilesDir(), "cierre.txt"); if (!f.exists()) return ""; try (FileInputStream in = new FileInputStream(f)) { byte[] b = new byte[(int) f.length()]; int n = in.read(b); return new String(b, 0, Math.max(0, n), "UTF-8"); } catch (IOException e) { return ""; } finally { f.delete(); } }
        @JavascriptInterface public void awake(boolean on) { runOnUiThread(() -> { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }); }
        /** Las lentes del teléfono y cuántos grados ve cada una por su lado largo. Muchos traen dos modos de la frontal, normal y amplio, como si fueran cámaras distintas. */
        @JavascriptInterface public String camaras() {
            org.json.JSONArray l = new org.json.JSONArray(); try { android.hardware.camera2.CameraManager m = (android.hardware.camera2.CameraManager) getSystemService(CAMERA_SERVICE);
                for (String id : m.getCameraIdList()) try { android.hardware.camera2.CameraCharacteristics c = m.getCameraCharacteristics(id); Integer d = c.get(android.hardware.camera2.CameraCharacteristics.LENS_FACING); float[] f = c.get(android.hardware.camera2.CameraCharacteristics.LENS_INFO_AVAILABLE_FOCAL_LENGTHS); android.util.SizeF t = c.get(android.hardware.camera2.CameraCharacteristics.SENSOR_INFO_PHYSICAL_SIZE); android.graphics.Rect a = c.get(android.hardware.camera2.CameraCharacteristics.SENSOR_INFO_ACTIVE_ARRAY_SIZE); android.util.Size p = c.get(android.hardware.camera2.CameraCharacteristics.SENSOR_INFO_PIXEL_ARRAY_SIZE);
                    if (d == null || f == null || f.length == 0 || t == null) continue; float min = f[0]; for (float x : f) min = Math.min(min, x); double ancho = t.getWidth(); if (a != null && p != null && p.getWidth() > 0) ancho *= Math.min(1.0, a.width() / (double) p.getWidth());
                    float z = 1; if (Build.VERSION.SDK_INT >= 30) { android.util.Range<Float> r = c.get(android.hardware.camera2.CameraCharacteristics.CONTROL_ZOOM_RATIO_RANGE); if (r != null) z = r.getLower(); }
                    l.put(new org.json.JSONObject().put("id", id).put("lado", d == android.hardware.camera2.CameraCharacteristics.LENS_FACING_FRONT ? "user" : d == android.hardware.camera2.CameraCharacteristics.LENS_FACING_BACK ? "environment" : "otra").put("ve", Math.round(Math.toDegrees(2 * Math.atan(ancho / 2 / min)))).put("zoom", Math.round(z * 100) / 100.0)); } catch (Exception e) { android.util.Log.w("ADN", "cámara " + id, e); }
            } catch (Exception e) { android.util.Log.w("ADN", "cámaras", e); } return l.toString();
        }
        /** El muro de a dos necesita el teléfono acostado; el resto de la app va siempre parada. */
        @JavascriptInterface public void girar(boolean acostado) { runOnUiThread(() -> setRequestedOrientation(acostado ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT)); }
        @JavascriptInterface public double volume() { AudioManager a = (AudioManager) getSystemService(AUDIO_SERVICE); return a.getStreamVolume(AudioManager.STREAM_MUSIC) / (double) Math.max(1, a.getStreamMaxVolume(AudioManager.STREAM_MUSIC)); }
        @JavascriptInterface public boolean cameraDenied() { return checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED; }
        @JavascriptInterface public void openSettings() { runOnUiThread(() -> startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())))); }
        @JavascriptInterface public void bars(boolean dark, String color) {
            runOnUiThread(() -> {
                try { root.setBackgroundColor(Color.parseColor(color)); } catch (Exception e) { root.setBackgroundColor(Color.rgb(0x17, 0x17, 0x17)); }
                if (Build.VERSION.SDK_INT >= 30) { WindowInsetsController c = getWindow().getInsetsController(); int m = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS; if (c != null) c.setSystemBarsAppearance(dark ? 0 : m, m); }
            });
        }
        @JavascriptInterface public void shareApp() { runOnUiThread(() -> { try { Uri u = Uri.parse("content://" + getPackageName() + ".apk/ADN-Ritmo-" + BuildConfig.VERSION_NAME + ".apk"); Intent s = new Intent(Intent.ACTION_SEND).setType("application/vnd.android.package-archive").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION); s.setClipData(ClipData.newRawUri("ADN Ritmo", u)); startActivity(Intent.createChooser(s, "Compartir ADN Ritmo")); } catch (Exception e) { Log.e("ADNRitmo", "compartir app", e); } }); }
        /** Respaldo si la API de GitHub no responde (límite de pedidos): la página de la última versión redirige a su etiqueta. */
        @JavascriptInterface public String latestTag() { try { HttpURLConnection c = (HttpURLConnection) new URL("https://github.com/victortandil/ADN-Ritmo/releases/latest").openConnection(); c.setInstanceFollowRedirects(false); c.setConnectTimeout(10000); c.setReadTimeout(10000); c.setRequestMethod("HEAD"); c.getResponseCode(); String l = c.getHeaderField("Location"); c.disconnect(); if (l == null) return ""; int i = l.indexOf("/tag/"); return i < 0 ? "" : l.substring(i + 5); } catch (Exception e) { Log.w("ADNRitmo", "etiqueta", e); return ""; } }
        @JavascriptInterface public void convertVideo(String id, String url) {
            int i = url.indexOf("media/"); Uri m = i < 0 ? null : media.get(url.substring(i + 6).replaceAll("[?#].*$", ""));
            if (m == null) { js("r", id, null); return; }
            runOnUiThread(() -> convertTry(id, m, 0));
        }
        // ---------- canciones propias: se guarda el permiso de lectura, no se copian ----------
        @JavascriptInterface public void pickSongs(String id) {
            pickId = id;
            runOnUiThread(() -> { Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES, new String[] { "audio/*", "application/ogg", "application/octet-stream" }).addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true); try { startActivityForResult(i, SONGS); } catch (ActivityNotFoundException e) { js("r", id, null); } });
        }
        @JavascriptInterface public void pickFolder(String id) {
            pickId = id;
            runOnUiThread(() -> { try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION).putExtra(android.provider.DocumentsContract.EXTRA_INITIAL_URI, android.provider.DocumentsContract.buildDocumentUri("com.android.externalstorage.documents", "primary:Music")), FOLDER); } catch (ActivityNotFoundException e) { js("r", id, null); } });
        }
        // ---------- modo versus ----------
        @JavascriptInterface public void vsPermiso(String id) {
            String[] p = Build.VERSION.SDK_INT >= 33 ? new String[] { Manifest.permission.BLUETOOTH_ADVERTISE, Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.NEARBY_WIFI_DEVICES } : Build.VERSION.SDK_INT >= 31 ? new String[] { Manifest.permission.BLUETOOTH_ADVERTISE, Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION } : new String[] { Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION };
            boolean ok = true; for (String x : p) ok &= checkSelfPermission(x) == PackageManager.PERMISSION_GRANTED;
            if (ok) js("r", id, "ok"); else runOnUiThread(() -> { versusId = id; requestPermissions(p, VERSUS); });
        }
        @JavascriptInterface public void vsCrear(String n) { runOnUiThread(() -> cercano().crear(n)); }
        @JavascriptInterface public void vsBuscar(String n) { runOnUiThread(() -> cercano().buscar(n)); }
        @JavascriptInterface public void vsConectar(String id) { runOnUiThread(() -> cercano().conectar(id)); }
        @JavascriptInterface public void vsAceptar(boolean si) { runOnUiThread(() -> cercano().aceptar(si)); }
        @JavascriptInterface public void vsEnviar(String t) { cercano().enviar(t); }
        @JavascriptInterface public void vsCerrar() { runOnUiThread(() -> { if (cercano != null) cercano.cerrar(); }); }
        /** Toda la música del teléfono, según el índice de Android. */
        @JavascriptInterface public void allSongs(String id) {
            String p = Build.VERSION.SDK_INT >= 33 ? Manifest.permission.READ_MEDIA_AUDIO : Manifest.permission.READ_EXTERNAL_STORAGE;
            if (checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED) io.execute(() -> library(id)); else runOnUiThread(() -> { audioId = id; requestPermissions(new String[] { p }, AUDIO); });
        }
        /** Un pedazo de canción ya decodificado: "dirección frecuencia canales". */
        @JavascriptInterface public void pcm(String id, String uri, double from, double dur) {
            io.execute(() -> { try { Pcm r = Pcm.read(MainActivity.this, Uri.parse(uri), (long) from, (long) dur); String k = UUID.randomUUID().toString(); blobs.put(k, r.data); js("r", id, BASE + "pcm/" + k + " " + r.rate + " " + r.channels); } catch (Throwable e) { Log.e("ADNRitmo", "decodificar", e); js("r", id, "error:" + (e instanceof OutOfMemoryError ? "falta memoria" : e instanceof java.io.FileNotFoundException || e instanceof SecurityException ? "la canción ya no está en el teléfono" : e instanceof IOException && e.getMessage() != null && !e.getMessage().contains("prepare") && !e.getMessage().contains("instantiate") ? e.getMessage() : "formato no compatible")); } });
        }
        /** Dirección temporal para leer una canción; vacío si el archivo ya no está. */
        @JavascriptInterface public String openSong(String uri) {
            Uri u = Uri.parse(uri); if (!"content".equals(u.getScheme())) return "";
            try (InputStream in = getContentResolver().openInputStream(u)) { return in == null ? "" : expose(u); } catch (Exception e) { Log.w("ADNRitmo", "canción", e); return ""; }
        }
        @JavascriptInterface public void songInfo(String id, String uri) {
            io.execute(() -> {
                JSONObject o = new JSONObject(); android.media.MediaMetadataRetriever m = new android.media.MediaMetadataRetriever();
                try { m.setDataSource(MainActivity.this, Uri.parse(uri)); o.put("titulo", m.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_TITLE)); o.put("artista", m.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_ARTIST)); o.put("genero", m.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_GENRE)); o.put("ms", m.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_DURATION)); }
                catch (Exception e) { Log.w("ADNRitmo", "datos de la canción", e); } finally { try { m.release(); } catch (Exception ignored) { } }
                js("r", id, o.toString());
            });
        }
        @JavascriptInterface public void pickType(String id, String mime) {
            pickId = id;
            runOnUiThread(() -> { Intent i = new Intent(Intent.ACTION_GET_CONTENT).setType(mime).addCategory(Intent.CATEGORY_OPENABLE); try { startActivityForResult(i, PICK); } catch (ActivityNotFoundException e) { js("r", id, null); } });
        }
        @JavascriptInterface public boolean begin(String id, String name, String mime, String mode) {
            try { Job j = new Job(); j.id = id; j.name = name.replaceAll("[^\\w.\\-]", "_"); j.mime = mime; j.mode = mode; File dir = new File(getCacheDir(), "salida_" + System.nanoTime()); dir.mkdirs(); j.file = new File(dir, j.name); j.out = new FileOutputStream(j.file); job = j; return true; }
            catch (IOException e) { Log.e("ADNRitmo", "begin", e); return false; }
        }
        @JavascriptInterface public boolean chunk(String b64) { try { job.out.write(Base64.decode(b64, Base64.DEFAULT)); return true; } catch (Exception e) { Log.e("ADNRitmo", "chunk", e); return false; } }
        @JavascriptInterface public void end() {
            final Job j = job; job = null;
            io.execute(() -> {
                try {
                    j.out.close();
                    if (j.mode.equals("versus")) { cercano().archivo(j.file); js("r", j.id, "ok"); return; }
                    Uri u = store(j);
                    drop(j);
                    if (j.mode.equals("share")) { Intent s = new Intent(Intent.ACTION_SEND).setType(j.mime).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION); s.setClipData(ClipData.newRawUri(j.name, u)); runOnUiThread(() -> startActivity(Intent.createChooser(s, "Compartir"))); }
                    js("r", j.id, "ok");
                } catch (Exception e) { Log.e("ADNRitmo", "guardar", e); drop(j); js("r", j.id, "error"); }
            });
        }
        @JavascriptInterface public void install(String url) {
            if (!url.toLowerCase().startsWith(RELEASES)) { js("upd", "error", "Dirección no válida"); return; }
            if (!getPackageManager().canRequestPackageInstalls()) {
                updateUrl = url;
                runOnUiThread(() -> startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())), SOURCES));
                return;
            }
            io.execute(() -> update(url));
        }
    }

    private void drop(Job j) { j.file.delete(); File p = j.file.getParentFile(); if (p != null) p.delete(); }

    private final Map<String, Object> vidLocks = new java.util.concurrent.ConcurrentHashMap<>();
    private File vidFile(Uri m) throws IOException {
        if ("file".equals(m.getScheme())) return new File(m.getPath());
        String key = Integer.toHexString(m.toString().hashCode()); File dir = new File(getCacheDir(), "vid"); dir.mkdirs(); File f = new File(dir, key + ".bin");
        synchronized (vidLocks.computeIfAbsent(key, k -> new Object())) {
            if (f.exists() && f.length() > 0) { f.setLastModified(System.currentTimeMillis()); return f; }
            File[] old = dir.listFiles(); if (old != null && old.length >= 4) { java.util.Arrays.sort(old, (a, b) -> Long.compare(a.lastModified(), b.lastModified())); for (int i = 0; i < old.length - 3; i++) old[i].delete(); }
            File tmp = new File(dir, key + ".part");
            try (InputStream in = getContentResolver().openInputStream(m); java.io.OutputStream out = new java.io.FileOutputStream(tmp)) { if (in == null) throw new IOException("sin archivo"); byte[] b = new byte[1 << 20]; int n; while ((n = in.read(b)) > 0) out.write(b, 0, n); }
            if (!tmp.renameTo(f)) throw new IOException("no se pudo copiar el video");
            return f;
        }
    }
    /* modos para pasar HDR a normal, del mejor al más simple: OpenGL (no todos los teléfonos), el decodificador del teléfono, o leerlo como si fuera normal */
    private static final int[] HDR_MODES = { androidx.media3.transformer.Composition.HDR_MODE_TONE_MAP_HDR_TO_SDR_USING_OPEN_GL, androidx.media3.transformer.Composition.HDR_MODE_TONE_MAP_HDR_TO_SDR_USING_MEDIACODEC, androidx.media3.transformer.Composition.HDR_MODE_EXPERIMENTAL_FORCE_INTERPRET_HDR_AS_SDR };
    private void convertTry(String id, Uri m, int k) {
        try {
            File dir = new File(getCacheDir(), "conv"); dir.mkdirs(); File[] old = dir.listFiles(); if (old != null) for (File f : old) if (System.currentTimeMillis() - f.lastModified() > 86400000L) f.delete();
            final File out = new File(dir, UUID.randomUUID() + ".mp4");
            androidx.media3.transformer.Transformer t = new androidx.media3.transformer.Transformer.Builder(this)
                .setVideoMimeType(androidx.media3.common.MimeTypes.VIDEO_H264).setAudioMimeType(androidx.media3.common.MimeTypes.AUDIO_AAC)
                .addListener(new androidx.media3.transformer.Transformer.Listener() {
                    @Override public void onCompleted(androidx.media3.transformer.Composition c, androidx.media3.transformer.ExportResult r) { Log.i("ADNRitmo", "video convertido, modo " + k); js("r", id, expose(Uri.fromFile(out))); }
                    @Override public void onError(androidx.media3.transformer.Composition c, androidx.media3.transformer.ExportResult r, androidx.media3.transformer.ExportException e) { Log.e("ADNRitmo", "convertir video, modo " + k, e); out.delete(); if (k + 1 < HDR_MODES.length * 2) runOnUiThread(() -> convertTry(id, m, k + 1)); else js("r", id, null); }
                }).build();
            androidx.media3.transformer.EditedMediaItem.Builder ib = new androidx.media3.transformer.EditedMediaItem.Builder(androidx.media3.common.MediaItem.fromUri(m));
            if ((k & 1) == 0) { /* primero se prueba achicando a 1080 del lado corto y a 30 cuadros por segundo: un video 4K de 60 cuadros tarda 8 veces más en leerse al editar y grabar; si falla, se convierte sin achicar */
                int sw = 0, sh = 0; android.media.MediaMetadataRetriever mr = new android.media.MediaMetadataRetriever(); try { mr.setDataSource(this, m); sw = Integer.parseInt(mr.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)); sh = Integer.parseInt(mr.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)); } catch (Exception ignored) { } finally { try { mr.release(); } catch (Exception ignored) { } }
                java.util.List<androidx.media3.common.Effect> fx = new java.util.ArrayList<>(); fx.add(androidx.media3.effect.FrameDropEffect.createDefaultFrameDropEffect(30f));
                int sm = Math.min(sw, sh); if (sm > 1080) { float sc = 1080f / sm; fx.add(new androidx.media3.effect.ScaleAndRotateTransformation.Builder().setScale(sc, sc).build()); }
                ib.setEffects(new androidx.media3.transformer.Effects(java.util.Collections.emptyList(), fx)); Log.i("ADNRitmo", "convertir achicando " + sw + "x" + sh);
            }
            androidx.media3.transformer.EditedMediaItem item = ib.build();
            androidx.media3.transformer.Composition comp = new androidx.media3.transformer.Composition.Builder(new androidx.media3.transformer.EditedMediaItemSequence(java.util.Collections.singletonList(item))).setHdrMode(HDR_MODES[k >> 1]).build();
            t.start(comp, out.getAbsolutePath());
        } catch (Exception e) { Log.e("ADNRitmo", "convertir video", e); if (k + 1 < HDR_MODES.length * 2) convertTry(id, m, k + 1); else js("r", id, null); }
    }
    private WebResourceResponse ranged(Uri m, WebResourceRequest r, Map<String, String> h) throws IOException {
        String rg = r.getRequestHeaders().get("Range"); if (rg == null) rg = r.getRequestHeaders().get("range");
        /* se sirve desde la copia en caché: un archivo común, donde saltar a cualquier parte es confiable */ final File vf = vidFile(m); final android.os.ParcelFileDescriptor pfd = android.os.ParcelFileDescriptor.open(vf, android.os.ParcelFileDescriptor.MODE_READ_ONLY);
        long len = vf.length(); long a = 0, b = len - 1;
        if (rg != null && rg.startsWith("bytes=")) { String[] q = rg.substring(6).split("-", 2); try { if (!q[0].isEmpty()) a = Long.parseLong(q[0].trim()); if (q.length > 1 && !q[1].trim().isEmpty()) b = Math.min(len - 1, Long.parseLong(q[1].trim())); } catch (NumberFormatException e) { a = 0; b = len - 1; } }
        if (a > b || a >= len) { pfd.close(); h.put("Content-Range", "bytes */" + len); return new WebResourceResponse("text/plain", null, 416, "Range Not Satisfiable", h, new ByteArrayInputStream(new byte[0])); }
        /* el WebView saltea él mismo hasta el byte pedido: se entrega desde el principio y se corta en b (si saltáramos acá, se saltaría dos veces) */ java.io.FileInputStream fin = new java.io.FileInputStream(pfd.getFileDescriptor()); final long n = b - a + 1;
        final long total = b + 1; InputStream in = new java.io.FilterInputStream(fin) { long left = total;
            @Override public long skip(long k) throws IOException { long d = super.skip(Math.min(k, Math.max(0, left))); if (d > 0) left -= d; return d; }
            @Override public int read() throws IOException { if (left <= 0) return -1; int c = super.read(); if (c >= 0) left--; return c; }
            @Override public int read(byte[] x, int o, int l) throws IOException { if (left <= 0) return -1; int c = super.read(x, o, (int) Math.min(l, left)); if (c > 0) left -= c; return c; }
            @Override public void close() throws IOException { try { super.close(); } finally { pfd.close(); } } };
        String mt = getContentResolver().getType(m); if (mt == null) mt = "video/mp4";
        h.put("Accept-Ranges", "bytes"); h.put("Content-Length", String.valueOf(n));
        if (rg == null) return new WebResourceResponse(mt, null, 200, "OK", h, in);
        h.put("Content-Range", "bytes " + a + "-" + b + "/" + len); return new WebResourceResponse(mt, null, 206, "Partial Content", h, in);
    }
    private void library(String id) {
        org.json.JSONArray a = new org.json.JSONArray(); boolean g = Build.VERSION.SDK_INT >= 30; Uri base = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
        java.util.List<String> col = new java.util.ArrayList<>(java.util.Arrays.asList(MediaStore.Audio.Media._ID, MediaStore.Audio.Media.DISPLAY_NAME, MediaStore.Audio.Media.SIZE, MediaStore.Audio.Media.DURATION, MediaStore.Audio.Media.TITLE, MediaStore.Audio.Media.ARTIST, MediaStore.Audio.Media.RELATIVE_PATH)); if (g) col.add(MediaStore.Audio.Media.GENRE);
        try (android.database.Cursor c = getContentResolver().query(base, col.toArray(new String[0]), null, null, MediaStore.Audio.Media.DISPLAY_NAME)) {
            while (c != null && c.moveToNext()) {
                String path = String.valueOf(c.getString(6)); long ms = c.getLong(3); if (path.matches("(?i)(.*/)?(Ringtones|Notifications|Alarms|Recordings|Voice Recorder|WhatsApp( Business)? Voice Notes|WhatsApp( Business)? (Notifications|Ringtones)|Call)/.*") || (ms > 0 && ms < 15000)) continue;
                String ar = c.getString(5), n = c.getString(1), t = c.getString(4); if ("<unknown>".equals(ar)) ar = null; if (t != null && n != null && n.startsWith(t)) t = null;
                a.put(new JSONObject().put("ref", android.content.ContentUris.withAppendedId(base, c.getLong(0)).toString()).put("nombre", n).put("peso", c.getLong(2)).put("ms", ms).put("titulo", t).put("artista", ar).put("carpeta", path.replaceAll("/$", "")).put("genero", g ? c.getString(7) : null));
            }
        } catch (Exception e) { Log.e("ADNRitmo", "biblioteca", e); }
        js("r", id, a.toString());
    }
    private JSONObject song(Uri u, String folder) throws Exception {
        JSONObject o = new JSONObject().put("ref", u.toString()).put("carpeta", folder);
        try (android.database.Cursor c = getContentResolver().query(u, new String[] { android.provider.OpenableColumns.DISPLAY_NAME, android.provider.OpenableColumns.SIZE }, null, null, null)) { if (c != null && c.moveToFirst()) o.put("nombre", c.getString(0)).put("peso", c.getLong(1)); }
        return o;
    }
    /** Junta los audios de la carpeta elegida y sus subcarpetas. */
    private void walk(Uri tree, String doc, String path, int depth, org.json.JSONArray out) throws Exception {
        java.util.List<String[]> dirs = new java.util.ArrayList<>();
        try (android.database.Cursor c = getContentResolver().query(android.provider.DocumentsContract.buildChildDocumentsUriUsingTree(tree, doc), new String[] { android.provider.DocumentsContract.Document.COLUMN_DOCUMENT_ID, android.provider.DocumentsContract.Document.COLUMN_DISPLAY_NAME, android.provider.DocumentsContract.Document.COLUMN_MIME_TYPE, android.provider.DocumentsContract.Document.COLUMN_SIZE }, null, null, null)) {
            while (c != null && c.moveToNext() && out.length() < 1000) {
                String id = c.getString(0), n = c.getString(1), m = String.valueOf(c.getString(2));
                if (android.provider.DocumentsContract.Document.MIME_TYPE_DIR.equals(m)) { if (depth < 5 && n != null && !n.startsWith(".")) dirs.add(new String[] { id, path + "/" + n }); }
                else if (m.startsWith("audio/") || (n != null && n.toLowerCase().matches(".*\\.(mp3|m4a|aac|ogg|opus|flac|wav)$"))) out.put(new JSONObject().put("ref", android.provider.DocumentsContract.buildDocumentUriUsingTree(tree, id).toString()).put("nombre", n).put("peso", c.getLong(3)).put("carpeta", path));
            }
        }
        for (String[] x : dirs) walk(tree, x[0], x[1], depth + 1, out);
    }
    private Uri store(Job j) throws IOException {
        boolean img = j.mime.matches("image/(jpeg|png|webp)"), vid = j.mime.startsWith("video/");
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, j.name); v.put(MediaStore.MediaColumns.MIME_TYPE, j.mime);
        v.put(MediaStore.MediaColumns.RELATIVE_PATH, (img ? Environment.DIRECTORY_PICTURES : vid ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_DOWNLOADS) + "/ADN Ritmo"); v.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri u = getContentResolver().insert(img ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI : vid ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
        if (u == null) throw new IOException("MediaStore");
        try { copy(j.file, u); } catch (IOException e) { getContentResolver().delete(u, null, null); throw e; }
        v.clear(); v.put(MediaStore.MediaColumns.IS_PENDING, 0); getContentResolver().update(u, v, null, null);
        return u;
    }

    private void copy(File f, Uri u) throws IOException {
        try (InputStream in = new FileInputStream(f); OutputStream o = getContentResolver().openOutputStream(u, "w")) { if (o == null) throw new IOException("destino"); pipe(in, o, null); }
    }

    private interface Progress { void at(long n); }
    private static void pipe(InputStream in, OutputStream o, Progress p) throws IOException { byte[] b = new byte[1 << 16]; int n; long t = 0; while ((n = in.read(b)) > 0) { o.write(b, 0, n); t += n; if (p != null) p.at(t); } }

    private void update(String url) {
        PackageInstaller pi = getPackageManager().getPackageInstaller(); int sid = -1;
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setInstanceFollowRedirects(true);
            if (c.getResponseCode() != 200) throw new IOException("respuesta " + c.getResponseCode());
            long total = c.getContentLengthLong();
            PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            sp.setAppPackageName(getPackageName());
            if (Build.VERSION.SDK_INT >= 31) sp.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
            sid = pi.createSession(sp);
            try (PackageInstaller.Session s = pi.openSession(sid)) {
                try (InputStream in = c.getInputStream(); OutputStream o = s.openWrite("adnritmo", 0, total > 0 ? total : -1)) {
                    final int[] last = {-1};
                    pipe(in, o, n -> { int q = total > 0 ? (int) (n * 100 / total) : 0; if (q != last[0]) { last[0] = q; js("upd", "pct", String.valueOf(q)); } });
                    s.fsync(o);
                }
                js("upd", "inst", null);
                PendingIntent p = PendingIntent.getBroadcast(this, sid, new Intent(this, InstallReceiver.class), PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
                s.commit(p.getIntentSender());
            }
        } catch (Exception e) {
            Log.e("ADNRitmo", "actualizar", e);
            if (sid >= 0) try { pi.abandonSession(sid); } catch (Exception ignored) { }
            js("upd", "error", "Falló la descarga. Revisá la conexión");
        }
    }

    @Override protected void onActivityResult(int q, int r, Intent d) {
        super.onActivityResult(q, r, d);
        if (q == PICK) { String id = pickId; pickId = null; if (id != null) js("r", id, r == RESULT_OK && d != null && d.getData() != null ? expose(d.getData()) : null); }
        else if (q == SONGS) {
            String id = pickId; pickId = null; if (id == null) return; if (r != RESULT_OK || d == null) { js("r", id, null); return; }
            java.util.List<Uri> L = new java.util.ArrayList<>(); ClipData c = d.getClipData(); if (c != null) for (int i = 0; i < c.getItemCount(); i++) L.add(c.getItemAt(i).getUri()); else if (d.getData() != null) L.add(d.getData());
            io.execute(() -> { org.json.JSONArray a = new org.json.JSONArray(); for (Uri u : L) try { getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION); a.put(song(u, "")); } catch (Exception e) { Log.e("ADNRitmo", "elegir canción", e); } js("r", id, a.toString()); });
        }
        else if (q == FOLDER) {
            String id = pickId; pickId = null; if (id == null) return; if (r != RESULT_OK || d == null || d.getData() == null) { js("r", id, null); return; } Uri t = d.getData();
            io.execute(() -> { org.json.JSONArray a = new org.json.JSONArray(); try { getContentResolver().takePersistableUriPermission(t, Intent.FLAG_GRANT_READ_URI_PERMISSION); String top = android.provider.DocumentsContract.getTreeDocumentId(t); walk(t, top, top.substring(Math.max(top.lastIndexOf('/'), top.lastIndexOf(':')) + 1), 0, a); } catch (Exception e) { Log.e("ADNRitmo", "carpeta", e); } js("r", id, a.toString()); });
        }
        else if (q == SOURCES) { String u = updateUrl; updateUrl = null; if (u == null) return; if (getPackageManager().canRequestPackageInstalls()) io.execute(() -> update(u)); else js("upd", "error", "Para actualizar hay que permitir la instalación"); }
    }
}
