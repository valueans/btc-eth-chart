"""Make the public copy of analysis.json for the GitHub page: drops plan rows about his
positions and dollar P&L notes. Usage: python3 -I public_copy.py analysis.json out.json"""
import json, re, sys
a = json.load(open(sys.argv[1]))
pnl = re.compile(r'\s*\(?(?:about breakeven|locks? about|about)?\s*[+\u2212-]?\$[\d,.]+[^.;)]*\)?\.?', re.I)
def clean(s): return pnl.sub('', s).strip()
for v in a['assets'].values():
    v['plan'] = [[r[0], clean(r[1])] for r in v.get('plan', []) if not r[0].lower().startswith('position')]
    v['keys'] = [{**k, 'label': 'Swing stop'} if 'your stop' in k.get('label', '').lower() else k for k in v.get('keys', [])]
for c in a.get('changelog', []): c['text'] = clean(c['text'])
json.dump(a, open(sys.argv[2], 'w'), indent=1, ensure_ascii=False)
