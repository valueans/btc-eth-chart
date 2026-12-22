"""Make the public copy of analysis.json for the GitHub page. Keeps his positions, orders, sizes, stops
and dollar P&L off it: drops plan_lines, the Position and Stop plan rows, stop keys, and any sentence
that speaks of his own stop, position or orders. Usage: python3 -I public_copy.py analysis.json out.json"""
import json, re, sys
a = json.load(open(sys.argv[1]))
pnl = re.compile(r'\s*\(?(?:about breakeven|locks? about|about)?\s*[+\u2212-]?\$[\d,.]+[^.;)]*\)?\.?', re.I)
own = re.compile(r'\b(your|his|you)\b|position|order|filled|full size|under water|stops move|\b44,850\b', re.I)
mine = set()  # his own stop prices, taken from the keys before they are dropped
def clean(s):
    s = pnl.sub('', s).strip()
    parts = re.split(r'(?<=\.)\s+', s)
    return ' '.join(p for p in parts if not own.search(p) and not any(m in p for m in mine)).strip()
for v in a['assets'].values():
    mine.update(k.get('value', '') for k in v.get('keys', []) if 'stop' in k.get('label', '').lower())
mine.discard('')
for v in a['assets'].values():
    v['plan_lines'] = []
    v['plan'] = [[r[0], clean(r[1])] for r in v.get('plan', [])
                 if not re.match(r'(position|stop|cut|cancel)', r[0], re.I)]
    v['plan'] = [r for r in v['plan'] if r[1]]
    v['keys'] = [k for k in v.get('keys', []) if 'stop' not in k.get('label', '').lower()]
    v['levels'] = [l for l in v.get('levels', []) if not own.search(l.get('label', '')) and 'stop /' not in l.get('label', '').lower()]
    sc = v.get('scalp')
    if sc: sc['plan'] = [r for r in ([r[0], clean(r[1])] for r in sc.get('plan', [])) if r[1]]
    if sc:
        for l in sc.get('levels', []):
            if own.search(l.get('label', '')):
                l['label'] = '; '.join(x for x in l['label'].split('; ') if not own.search(x)) or 'Liquidity'
    for f in ('bias', 'headline'):
        if f in v: v[f] = clean(v[f]) or v[f].split('.')[0]
    for s in v.get('scenarios', []):
        for f in ('path', 'rule'): s[f] = clean(s[f]) or s[f]
for c in a.get('changelog', []): c['text'] = clean(c['text'])
json.dump(a, open(sys.argv[2], 'w'), indent=1, ensure_ascii=False)
