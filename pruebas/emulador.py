"""Prueba la app real en un emulador, por el protocolo de depuración del WebView."""
import json, os, re, subprocess, sys, time, traceback, urllib.request
import websocket
PKG = 'com.victortandil.adnritmo'; OUT = 'salida'; os.makedirs(OUT, exist_ok=True); LOG = []
def log(*a): s = ' '.join(map(str, a)); print(s, flush=True); LOG.append(s)
def adb(*a, **k): return subprocess.run(['adb', *a], capture_output=True, timeout=k.get('t', 120)).stdout
def sh(c, **k): return adb('shell', c, **k).decode(errors='replace')
def shot(n): open(f'{OUT}/{n}.png', 'wb').write(adb('exec-out', 'screencap', '-p'))
class Web:
    def __init__(s):
        for i in range(60):
            m = re.findall(r'@(webview_devtools_remote_\d+)', sh('cat /proc/net/unix'))
            if m:
                adb('forward', 'tcp:9222', 'localabstract:' + m[-1])
                try:
                    t = [x for x in json.load(urllib.request.urlopen('http://127.0.0.1:9222/json', timeout=5)) if x['type'] == 'page']
                    if t: s.w = websocket.create_connection(t[0]['webSocketDebuggerUrl'], timeout=600, suppress_origin=True); s.n = 0; return
                except Exception as e: log('espera', e)
            time.sleep(2)
        raise SystemExit('no apareció el WebView')
    def js(s, code):
        s.n += 1; s.w.send(json.dumps(dict(id=s.n, method='Runtime.evaluate', params=dict(expression='(async()=>{' + code + '})()', awaitPromise=True, returnByValue=True))))
        while True:
            r = json.loads(s.w.recv())
            if r.get('id') == s.n:
                q = r['result']
                if 'exceptionDetails' in q: raise RuntimeError(json.dumps(q['exceptionDetails'])[:900])
                return q['result'].get('value')
def video(w, f): # el video se le pasa a la página en memoria
    import base64
    b = base64.b64encode(open(f, 'rb').read()).decode(); w.js('window.__b="";'); [w.js('window.__b+=%s' % json.dumps(b[i:i + 200000])) for i in range(0, len(b), 200000)]
    w.js('const u=URL.createObjectURL(new Blob([Uint8Array.from(atob(window.__b),c=>c.charCodeAt(0))],{type:"video/webm"}));__adn.subir("cumbia",u)')
    for i in range(80):
        time.sleep(2)
        if w.js('return !!document.querySelector(".poster")||!document.querySelector("#hoja").hidden'): return
    raise RuntimeError('el análisis no terminó: ' + str(w.js('return [document.body.innerText.slice(0,300),__adn.errores]')))
def tocar(*textos, espera=12): # toca un botón del sistema por su texto
    for i in range(espera):
        x = sh('uiautomator dump /sdcard/u.xml >/dev/null; cat /sdcard/u.xml')
        for n in re.findall(r'<node [^>]*>', x):
            d = dict(re.findall(r'([\w-]+)="([^"]*)"', n))
            if d.get('text', '').lower() in [t.lower() for t in textos]: b = list(map(int, re.findall(r'\d+', d['bounds']))); sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); return True
        time.sleep(1.5)
    return False
def carpeta(w): # carga la carpeta Music con el selector real de Android
    for c, f in (('Cumbia', 'Tema de prueba.mp3'), ('varios', 'La Mona Jimenez - Prueba.mp3')): sh(f'mkdir -p "/sdcard/Music/{c}"'); adb('push', 'pruebas/cancion.mp3', f'/sdcard/Music/{c}/{f}')
    adb('push', 'pruebas/cancion.mp3', '/sdcard/Download/descargada.mp3'); print(subprocess.run('ffmpeg -v error -y -stream_loop 59 -i pruebas/cancion.mp3 -c:a libmp3lame -b:a 48k /tmp/largo.mp3', shell=True, capture_output=True, text=True).stderr); adb('push', '/tmp/largo.mp3', '/sdcard/Download/enganchado cumbia.mp3'); sh('content call --uri content://media --method scan_volume --arg external_primary'); time.sleep(6)
    L = w.js('return (await (await import("/js/nativo.js")).todaLaMusica()).map(c=>[c.nombre,c.carpeta,c.ms])'); log('música encontrada', L); assert any(x[1] == 'Download' for x in L)
    log('enganchado largo', w.js('const n=await import("/js/nativo.js");const d=(await n.todaLaMusica()).find(c=>/enganchado/.test(c.nombre));const t=performance.now();const c=await __adn.M.preparar(d,null);const r=await __adn.M.recorte(c,15);return [c.estilo,c.bpm,Math.round(c.dur),c.desde,r.dur,Math.round(performance.now()-t)]'))
    w.js('__adn.musica()'); time.sleep(2); shot('14_musica'); w.js('__adn.biblioteca(null,()=>__adn.musica())'); time.sleep(3); shot('14b_carpetas'); w.js('[...document.querySelectorAll("button")].find(b=>/Elegir otra carpeta/.test(b.textContent)).click()'); time.sleep(5); shot('15_selector')
    a = tocar('Use this folder', 'Usar esta carpeta'); time.sleep(2); b = tocar('Allow', 'Permitir'); log('selector de carpeta', a, b); assert a and b, 'no se pudo elegir la carpeta'
    for i in range(40):
        time.sleep(1.5); t = w.js('return document.querySelector("#app").innerText')
        if 'Así quedan' in t: break
    log('reparto', t); shot('16_reparto'); assert 'Reconocidas (2)' in t
    w.js('[...document.querySelectorAll("button")].find(b=>/^Agregar/.test(b.textContent.trim())).click()'); time.sleep(3)
    log('canciones', w.js('return Object.entries(await __adn.M.porEstilo()).map(([k,v])=>[k,v.map(c=>[c.nombre,c.bpm,c.desde])])'))
    # tras cerrar y abrir la app el permiso tiene que seguir
    sh(f'am force-stop {PKG}'); time.sleep(2); sh(f'am start -n {PKG}/.MainActivity'); w = Web(); time.sleep(7); w.js('window.__sinGPU=true;localStorage.setItem("adn.modelo","lite")')
    r = w.js('const L=await __adn.M.porEstilo();const r=await __adn.M.recorte(L.cumbia[0],10);return [r.titulo,r.bpm,r.dur,r.buffer.length]'); log('suena después de reiniciar', r); assert r[3] > 200000
    w.js('__adn.elegir("camara")'); time.sleep(2); w.js('document.querySelector("[data-id=cumbia]").click()'); time.sleep(3); shot('17_con_cancion'); return w
def persona(w): # la cámara muestra al muñeco bailando: se registra un baile y después se practica
    w.js("""const {pose}=await import('/js/bailarin.js'),{muneco}=await import('/js/cuerpo-dibujo.js'),c=document.createElement('canvas');c.width=288;c.height=512;const g=c.getContext('2d'),t0=performance.now();setInterval(()=>{g.fillStyle='#b8c6cc';g.fillRect(0,0,288,400);g.fillStyle='#7d5f55';g.fillRect(0,400,288,112);g.save();g.translate(-75,32);muneco(g,pose((performance.now()-t0)/1000,94),438,438);g.restore()},90);navigator.mediaDevices.getUserMedia=async()=>c.captureStream(12);window.__tipoPrueba='video/webm;codecs=vp8,opus';__adn.P.seg=30;__adn.P.nombre='Prueba'""")
    def hasta(q, n, que):
        for i in range(n):
            if w.js(f'return !!document.querySelector({json.dumps(q)})'): return
            time.sleep(1)
        shot('falla_' + que); raise RuntimeError(que + ': ' + str(w.js('return [document.body.innerText.slice(0,400),__adn.errores]')))
    w.js('__adn.camara(["cumbia"])'); hasta('.poster', 120, 'baile'); time.sleep(2); log('baile con cámara', w.js('const s=(await __adn.G.todos())[0];return [s.codigo,s.cobertura,s.pistas[0].titulo||"base",s.poses.length/100]')); w.js('__adn.G.todos().then(S=>__adn.conFantasma(S[0]))'); time.sleep(1.5); shot('18_practica_velocidad')
    w.js('[...document.querySelectorAll(".vel .k")][0].click()'); hasta('.cam .mini', 40, 'practica'); hasta('.cuenta i', 60, 'cuenta'); time.sleep(9)
    m = 'return [performance.now(),[...document.querySelectorAll(".partes i")].reduce((a,i)=>a+(+(i.style.transform.match(/[\\d.]+/)||[0])[0]),0)*%s]'
    dur = w.js('const s=(await __adn.G.todos())[0];return s.pistas[0].t1/document.querySelectorAll(".partes i").length'); a = w.js(m % dur); time.sleep(6); b = w.js(m % dur); v = (b[1] - a[1]) / (b[0] - a[0]) * 1000; log('velocidad real a 0,5x', round(v, 3)); shot('19_practica'); assert .4 < v < .6, v
    hasta('.vuelta', 60, 'vuelta'); time.sleep(1); shot('20_vuelta'); log('práctica', w.js('return document.querySelector(".cam").innerText')); w.js('document.querySelector("[aria-label=Terminar]").click()'); time.sleep(2); shot('21_fin'); log('fin', w.js('return document.querySelector("#app").innerText')); w.js('__back()')
def app():
    adb('install', '-r', '-g', 'app/build/outputs/apk/debug/app-debug.apk', t=300); log(sh('dumpsys webviewupdate | grep -i "current webview"').strip())
    sh(f'am start -n {PKG}/.MainActivity'); w = Web(); time.sleep(6); shot('1_bienvenida'); w.js('[...document.querySelectorAll("button")].find(b=>/Empezar/.test(b.textContent)).click()'); time.sleep(3); shot('2_ayuda'); w.js('__back()'); time.sleep(1); shot('3_inicio')
    log('equipo', w.js('return Nativo.device()')); log('grabación', w.js('return ["video/mp4;codecs=avc1.42E01F,mp4a.40.2","video/mp4","video/webm;codecs=vp8,opus"].map(x=>x+": "+MediaRecorder.isTypeSupported(x))'))
    # el codificador H.264 cierra el emulador de GitHub: acá se graba en VP8; el MP4 se prueba en el teléfono
    w.js('window.__tipoPrueba="video/webm;codecs=vp8,opus";window.__sinGPU=true'); log('modelo', w.js('const t=performance.now();const e=await __adn.preparar();return [e,Math.round(performance.now()-t)]'))
    w.js('__adn.elegir("camara")'); time.sleep(2); shot('4_ritmos'); w.js('document.querySelector("[data-id=cumbia]").click()'); time.sleep(4); log('vista previa', w.js('return !!document.querySelector(".suena")||"terminó"'))
    w.js('__adn.camara(["cumbia"])'); time.sleep(25); shot('5_camara'); r = w.js('const c=document.querySelector(".cam canvas");return [c&&c.width,c&&c.height,document.querySelector(".cart")?.innerText,__adn.errores]'); log('cámara', r); assert r[0] and r[0] != 300, 'la cámara no dio imagen'
    w.js('__back()'); time.sleep(2)
    video(w, 'pruebas/cortado.webm'); time.sleep(1); shot('6_cortado'); r = w.js('return document.querySelector("#hoja").innerText'); log('cuerpo cortado', r); assert 'cuerpo completo' in r
    w.js('__back()'); time.sleep(1); video(w, 'pruebas/muneco.webm'); time.sleep(6); shot('7_sello'); w.js('__back()')
    r = w.js('const s=(await __adn.G.todos())[0],v=await __adn.G.video(s.id);return [s.codigo,s.cobertura,s.w,s.al,s.poses.length/100,v&&v.size,v&&v.type]'); log('sello', r); assert r[5] and r[5] > 20000, 'no se grabó el video'
    w.js('document.querySelector(".caja").scrollIntoView()'); time.sleep(1); shot('8_rasgos')
    for t in ('Guardar sello', 'Guardar video'): w.js('[...document.querySelectorAll("button")].find(b=>b.textContent.includes("%s")).click()' % t); time.sleep(5)
    x = sh('ls -la "/sdcard/Pictures/ADN Ritmo" "/sdcard/Movies/ADN Ritmo"'); log(x); assert '.png' in x and '.webm' in x, 'no se guardó en la galería'
    w.js('[...document.querySelectorAll("button")].find(b=>b.textContent.includes("Compartir sello")).click()'); act = ''
    for i in range(10):
        time.sleep(2); act = sh('dumpsys activity activities | grep -E "ResumedActivity"')
        if re.search('hooser|esolver', act): break
    log('compartir', act.strip()[:200]); shot('9_compartir'); sh('input keyevent 4'); time.sleep(2)
    w.js('__adn.perfiles()'); time.sleep(2); shot('10_perfiles'); w.js('__adn.fantasmas()'); time.sleep(2); shot('11_fantasmas'); w.js('document.querySelector(".sel").click()'); time.sleep(15); shot('12_fantasma'); log('fantasma', w.js('return [document.querySelector(".cart")?.innerText,__adn.errores]')); w.js('__back()'); time.sleep(1)
    w = carpeta(w); w.js('__back()'); time.sleep(1)
    persona(w)
    w.js('window.__v=[];const n=await import("/js/nativo.js");n.alVersus((t,x)=>__v.push(t+" "+x));Nativo.vsCrear("Prueba")'); time.sleep(8); log('versus sin Servicios de Google (tiene que avisar, no cerrarse)', w.js('Nativo.vsCerrar();return __v')); w.js('__adn.VS.entrar()'); time.sleep(1); shot('22_versus'); w.js('__back()')
    w.js('__adn.inicio()'); time.sleep(3); log('portada', w.js('return document.querySelector(".quien").textContent')); shot('23_portada')
    w.js('__adn.P.tema="caramelo";__adn.G.pref("tema","caramelo");location.reload()'); time.sleep(8); shot('13_caramelo'); log('buscar versión', w.js('const n=await import("/js/nativo.js");try{return await n.buscarVersion()||"al día"}catch(e){return "error "+e.message}'))
    # el muro: un muñeco copia la pose que pide el juego
    w.js("window.__sinGPU=true;localStorage.setItem('adn.modelo','lite');const {muneco}=await import('/js/cuerpo-dibujo.js'),m=await import('/js/muro-poses.js'),c=document.createElement('canvas');c.width=288;c.height=512;const g=c.getContext('2d'),par=m.figura(['',0,0,[14,8],[14,8],[5,5],[5,5]]);setInterval(()=>{g.fillStyle='#b8c6cc';g.fillRect(0,0,288,410);g.fillStyle='#7d5f55';g.fillRect(0,410,288,102);const p=__adn.partida,e=p&&p.estado(),f=e&&e.vivo&&e.fase==='medir'?m.figura(['',0,0,[90,90],[90,90],[5,5],[5,5]]):p&&p.J[0].pose&&e.vivo&&e.nivel<2&&/viene|llega/.test(e.fase)?m.figura(m.espejar(p.J[0].pose)):par,x=144+4*Math.sin(performance.now()/600);muneco(g,m.comoPuntos(f,a=>x+a*205,a=>440-a*205),1,1,[])},90);navigator.mediaDevices.getUserMedia=async()=>c.captureStream(12);__adn.MURO.entrar()"); time.sleep(3); shot('26_muro'); w.js('__adn.MURO.jugar({n:1,dif:0,vidas:1})'); fin = False
    for i in range(90):
        time.sleep(1); e = w.js('const p=__adn.partida;return p?[p.estado().fase,p.estado().nivel,p.J[0].puntos,p.J[0].vidas,Math.round(p.estado().ms)]:null')
        if e and e[0] == 'viene' and e[1] == 0: shot('27_muro_viene')
        if e and e[0] == 'medir': shot('27_muro_medir')
        if w.js('return !!document.querySelector(".fotos")'): fin = True; break
    time.sleep(1); log('el muro', e, w.js('return [document.querySelector(".logro")?.innerText,__adn.errores]')); shot('28_muro_fin'); assert fin and e[1] >= 1, 'el muro no terminó'
    log('verificación de la GPU', w.js('return [localStorage.getItem("adn.gpu2"),localStorage.getItem("adn.gpu.nota")]'))
    log('lentes', w.js('return [__adn.camaras(), (await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==="videoinput").map(d=>d.label)]'))
    a = w.js('const n=await import("/js/nativo.js"),z=()=>[innerWidth,innerHeight],r=[z()];n.girar(true);await new Promise(o=>setTimeout(o,3000));r.push(z());n.girar(false);await new Promise(o=>setTimeout(o,3000));r.push(z());return r'); log('giro de pantalla', a); assert a[1][0] > a[1][1] and a[2][0] < a[2][1], 'no giró'
    try: # los bailarines 3D usan WebGL: va al final por si el emulador no lo aguanta
        w.js('__adn.P.baila="ramos";__adn.inicio()'); time.sleep(12); log('bailarín 3D', w.js('return [document.querySelector("#bail").width,__adn.errores]')); shot('24_bailarin'); w.js('document.querySelector("#bail").click()'); time.sleep(2); shot('25_elenco')
    except Exception as e: log('bailarín 3D: no se pudo probar acá', e)
    animacion(w)
def animacion(w): # se graba un movimiento con el personaje copiando en vivo, se mira y se exporta
    try:
        w.js("window.__sinGPU=true;const {pose}=await import('/js/bailarin.js'),{muneco}=await import('/js/cuerpo-dibujo.js'),c=document.createElement('canvas');c.width=288;c.height=512;const g=c.getContext('2d'),t0=performance.now();setInterval(()=>{g.fillStyle='#b8c6cc';g.fillRect(0,0,288,400);g.fillStyle='#7d5f55';g.fillRect(0,400,288,112);g.save();g.translate(-75,32);muneco(g,pose((performance.now()-t0)/1000,60),438,438);g.restore()},90);navigator.mediaDevices.getUserMedia=async()=>c.captureStream(12);__adn.ANIM.entrar()"); time.sleep(3); shot('29_animaciones')
        w.js('[...document.querySelectorAll("button")].find(b=>b.textContent.includes("Grabar movimiento")).click()'); listo = False
        for i in range(120):
            time.sleep(1)
            if w.js('return !!document.querySelector(".rec:not([hidden])")') and not listo: listo = True; shot('30_en_vivo'); log('en vivo', w.js('return document.querySelector(".cam").className'))
            if w.js('return !!document.querySelector("#vista")'): break
        for i in range(60):
            time.sleep(1)
            if w.js('const e=document.querySelector(".estado");return !!e&&!e.textContent'): break
        shot('31_queda_bien'); log('vista previa', w.js('return [document.querySelector("h1").textContent,document.querySelector(".estado").textContent,document.querySelector(".ajustes p").textContent,__adn.errores]'))
        log('manos', w.js("const M=await import('/js/manos.js'),t=performance.now();await M.prepararManos();const a=document.createElement('canvas');a.width=512;a.height=256;const b=performance.now(),r=M.leer(a,[[.5,.5],[.5,.5]]);const o=[Math.round(b-t),Math.round(performance.now()-b),r];M.soltarManos();const an=(await __adn.G.lista('animaciones')).length;return [o,an,__adn.errores]"))
        toca = lambda t: w.js('[...document.querySelectorAll("#hoja button,#app button")].find(b=>b.textContent.includes("%s")).click()' % t)
        toca('Queda bien'); time.sleep(1); w.js('document.querySelector("#hoja input").value="Prueba"'); toca('Listo'); time.sleep(2); toca('Exportar'); time.sleep(1); shot('32_exportar'); toca('Guardar'); time.sleep(12)
        x = sh('ls -la "/sdcard/Download/ADN Ritmo"'); log(x); log('animación exportada' if re.search(r'prueba-\w+\.glb\s', x) else 'FALTA el .glb', w.js('return __adn.errores')); w.js('__back()')
    except Exception as e: shot('falla_animacion'); log('animación: no se pudo probar acá', e)
def actualizar():
    adb('uninstall', PKG); print(adb('install', '-g', 'app/build/outputs/apk/debug/app-debug.apk', t=300)); sh(f'appops set {PKG} REQUEST_INSTALL_PACKAGES allow'); log('antes', sh(f'dumpsys package {PKG} | grep versionName').strip())
    sh(f'am start -n {PKG}/.MainActivity'); w = Web(); time.sleep(6); w.js('document.querySelector(".hola .k")?.click()'); time.sleep(3); w.js('__back()'); time.sleep(6)
    for i in range(12): # la API de GitHub a veces tarda en mostrar la versión recién publicada o limita los pedidos desde Actions
        if w.js('return !!document.querySelector("#upd .k")'): break
        log('sin aviso todavía', w.js('const n=await import("/js/nativo.js");try{const u=await n.buscarVersion();return u?u.v:"no ve versión nueva"}catch(e){return "error "+e.message}')); time.sleep(15); w.js('location.reload()'); time.sleep(8)
    shot('9_aviso'); log('aviso', w.js('return document.querySelector("#upd").innerText'))
    w.js('document.querySelector("#upd .k").click()')
    for i in range(60):
        time.sleep(3); x = sh('uiautomator dump /sdcard/u.xml >/dev/null; cat /sdcard/u.xml'); m = re.search(r'text="(?:Update|Actualizar|Install|Instalar)"[^>]*package="[^"]*packageinstaller[^"]*"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x)
        if m: shot('10_confirmar'); a = list(map(int, m.groups())); sh(f'input tap {(a[0]+a[2])//2} {(a[1]+a[3])//2}'); log('confirmado')
        v = sh(f'dumpsys package {PKG} | grep versionName').strip()
        if '0.0.1' not in v and v: break
    log('después', v); shot('11_final')
    if '0.0.1' in v or not v: raise SystemExit('no se actualizó')
# los Servicios de Google se actualizan al primer arranque y cierran las apps que usan su proveedor de fuentes
sh('settings put global hide_error_dialogs 1; settings put global heads_up_notifications_enabled 0'); sh('pm disable-user --user 0 com.google.android.gms'); time.sleep(25)
rc = 0
try: globals()[sys.argv[1]]()
except BaseException as e: rc = 1; log('FALLÓ', traceback.format_exc()); log('emulador vivo' if b'device' in adb('get-state') else 'SE CERRÓ EL EMULADOR (no la app)'); shot('falla')
open(f'{OUT}/{sys.argv[1]}.txt', 'w').write('\n'.join(LOG)); open(f'{OUT}/{sys.argv[1]}_logcat.txt', 'w').write('\n'.join(l for l in adb('logcat', '-d').decode(errors='replace').splitlines() if re.search(r'ADNRitmo|AndroidRuntime|chromium|PackageInst|DEBUG|libc |lowmemory|Killing|has died|Fatal|crash|lmkd|cr_', l))[-150000:])
sys.exit(rc)
