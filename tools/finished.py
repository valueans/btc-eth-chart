"""Hide lines and boxes of finished waves. Usage: python3 -I finished.py analysis.json
Marks dead: fib levels for a finished wave 2 / (ii) (labels starting 'Wave 2' or '(ii)') and targets already hit;
drops proj_zones whose label says the zone held or is done."""
import json, re, sys
a = json.load(open(sys.argv[1]))
for sym, v in a['assets'].items():
    for l in v.get('levels', []):
        if l['kind'] == 'fib' and (re.match(r'(Wave 2\b|\(ii\))', l['label']) or re.search(r':\s*hit\b', l['label'])):
            l['dead'] = True
    v['proj_zones'] = [z for z in v.get('proj_zones', []) if not re.search(r'\bheld\b|\bdone\b|\bfinished\b', z.get('label', ''), re.I)]
    print(sym, [l['p'] for l in v['levels'] if l.get('dead')], len(v['proj_zones']))
json.dump(a, open(sys.argv[1], 'w'), indent=1, ensure_ascii=False)
