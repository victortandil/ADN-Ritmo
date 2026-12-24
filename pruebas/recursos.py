"""Busca en Wikimedia Commons y Archive.org videos de baile y canciones con licencia libre, y deja un listado para elegir."""
import json, os, re, urllib.parse, urllib.request
os.makedirs('salida', exist_ok=True); UA = {'User-Agent': 'ADN-Ritmo/1.0 (https://github.com/victortandil/ADN-Ritmo)'}
def get(u):
    try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60))
    except Exception as e: print('falla', u[:120], e); return {}
limpio = lambda t: re.sub('<[^>]+>', '', t or '').strip()[:160]
def commons(q, tipo, n=40):
    r = get('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(dict(action='query', format='json', generator='search', gsrnamespace=6, gsrlimit=n, gsrsearch=f'{q} filetype:{tipo}', prop='imageinfo', iiprop='url|size|extmetadata|mime', iiextmetadatafilter='LicenseShortName|Artist|ImageDescription')))
    o = []
    for p in r.get('query', {}).get('pages', {}).values():
        i = p['imageinfo'][0]; m = i.get('extmetadata', {}); o.append(dict(q=q, t=p['title'], url=i['url'], w=i.get('width'), h=i.get('height'), dur=round(i.get('duration') or 0), mb=round(i['size'] / 1e6, 1), lic=m.get('LicenseShortName', {}).get('value'), aut=limpio(m.get('Artist', {}).get('value')), d=limpio(m.get('ImageDescription', {}).get('value'))))
    return o
def archive(q, n=60):
    r = get('https://archive.org/advancedsearch.php?' + urllib.parse.urlencode([('q', q), ('rows', n), ('output', 'json'), ('sort[]', 'downloads desc')] + [('fl[]', f) for f in ('identifier', 'title', 'creator', 'licenseurl', 'year', 'downloads', 'collection')]))
    return [dict(q=q[:70], **{k: (v if not isinstance(v, list) else v[:4]) for k, v in d.items()}) for d in r.get('response', {}).get('docs', [])]
V = {}
for q in ('dancing person', 'solo dance', 'salsa dance steps', 'cumbia dance', 'hip hop dance', 'shuffle dance', 'dance tutorial', 'house dance', 'breakdance', 'zumba', 'dancer performing', 'line dance', 'reggaeton dance', 'bachata', 'aerobics exercise', 'baile', 'funk dance', 'tap dance', 'contemporary dance solo'):
    for x in commons(q, 'video'): V[x['t']] = x
A = {}
for q in ('cumbia', 'salsa', 'bachata', 'reggaeton', 'hip hop song', 'funk song', 'house music', 'canción', 'Gardel', 'rap en español', 'cuarteto', 'tango vocal'):
    for x in commons(q, 'audio'): A[x['t']] = x
I = []
for g in ('cumbia', 'cuarteto', 'salsa', 'bachata', 'reggaeton', 'reggaetón', 'trap', 'hip hop español', 'house vocal', 'funk'):
    I += archive(f'(subject:"{g}" OR title:"{g}") AND mediatype:audio AND licenseurl:*creativecommons.org* AND NOT licenseurl:*nd*')
I += archive('creator:"Carlos Gardel" AND mediatype:audio', 30)
json.dump(dict(videos=list(V.values()), audios=list(A.values()), archive=I), open('salida/recursos.json', 'w'), ensure_ascii=False, indent=0); print(len(V), len(A), len(I))

# videos elegidos: 25 segundos, achicados, solo para probar la detección (no van en la app)
import subprocess, time
for p in json.load(open('pruebas/recursos_pedido.json')) if os.path.exists('pruebas/recursos_pedido.json') else []:
    time.sleep(3); r = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-user_agent', UA['User-Agent'], '-ss', '4', '-i', p['url'], '-t', '25', '-vf', "scale='if(gt(iw,ih),-2,540)':'if(gt(iw,ih),540,-2)'", '-r', '30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '27', '-c:a', 'aac', '-b:a', '96k', f"salida/{p['n']}.mp4"], capture_output=True, text=True); print(p['t'], r.returncode, r.stderr[-300:])
