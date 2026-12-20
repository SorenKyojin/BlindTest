#!/usr/bin/env python3
"""Ajoute/actualise le champ "views" (et vérifie les liens) dans les fichiers JSON.
Usage :  python update_views.py data.json [autre.json ...]
Avec une clé API YouTube Data v3 (recommandé, fiable) : YOUTUBE_API_KEY=xxx python update_views.py data.json
Sans clé, le script lit la page YouTube (moins fiable). Il affiche aussi le titre de chaque vidéo pour contrôler les liens."""
import json, os, re, sys, urllib.parse, urllib.request

ID = re.compile(r'(?:v=|youtu\.be/|embed/)([\w-]{11})')

def get(url, headers=None):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'fr', **(headers or {})})
    return urllib.request.urlopen(req, timeout=20).read().decode('utf-8', 'replace')

def via_api(ids, key):
    out = {}
    for i in range(0, len(ids), 50):
        q = urllib.parse.urlencode({'part': 'statistics,snippet', 'id': ','.join(ids[i:i+50]), 'key': key})
        for v in json.loads(get('https://www.googleapis.com/youtube/v3/videos?' + q))['items']:
            out[v['id']] = (int(v['statistics'].get('viewCount', 0)), v['snippet']['title'])
    return out

def via_page(vid):
    try:
        html = get('https://www.youtube.com/watch?v=' + vid, {'Cookie': 'CONSENT=YES+1; SOCS=CAI'})
    except Exception as e:
        return None, 'erreur : %s' % e
    m = re.search(r'"viewCount":"(\d+)"', html); t = re.search(r'<title>(.*?) - YouTube</title>', html)
    return (int(m.group(1)) if m else None), (t.group(1) if t else '?')

def main(files):
    key = os.environ.get('YOUTUBE_API_KEY')
    for f in files:
        data = json.load(open(f, encoding='utf-8'))
        ids = [m.group(1) for it in data if (m := ID.search(it.get('url', '')))]
        info = via_api(ids, key) if key else {}
        for it in data:
            m = ID.search(it.get('url', ''))
            if not m: continue
            views, title = info.get(m.group(1)) or via_page(m.group(1))
            if views is None:
                print('??  %-35s vue introuvable' % it['name']); continue
            it['views'] = views
            print('%-35s %12s vues | %s' % (it['name'][:35], format(views, ',').replace(',', ' '), title))
        json.dump(data, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        print('→ %s mis à jour' % f)

if __name__ == '__main__':
    main(sys.argv[1:] or ['data.json'])
