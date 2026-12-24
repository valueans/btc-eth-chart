"""Mark major support/resistance in analysis.json. Usage: python3 -I major_levels.py analysis.json picks.json
picks.json: {"BTCUSDT": [price, ...], ...}. A res/sup level within 0.02% of a pick gets "major": true, every other
res/sup level of that coin "major": false (hidden on the map). Invalidation lines whose label says the count died get "dead": true."""
import json, re, sys
a = json.load(open(sys.argv[1])); picks = json.load(open(sys.argv[2]))
for sym, ps in picks.items():
    v = a['assets'].get(sym)
    if not v: continue
    for l in v['levels']:
        if l['kind'] in ('res', 'sup'):
            l['major'] = any(abs(l['p'] / p - 1) <= 0.0002 for p in ps)
        if l['kind'] == 'inv' and re.search(r'\bdied\b|\bdead\b', l['label'], re.I):
            l['dead'] = True
    print(sym, [l['p'] for l in v['levels'] if l.get('major')])
json.dump(a, open(sys.argv[1], 'w'), indent=1, ensure_ascii=False)
