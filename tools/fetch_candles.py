"""Refresh candles.json from Bitget USDT-M perpetual candles (OKX perpetuals if Bitget refuses).
Run by the GitHub Action every 30 minutes so the page's saved snapshot never goes stale.
Keeps the existing layout: C[sym][tf] = {t0, step, c: [[o, h, l, c, v], ...]} with evenly spaced bars.
Usage: python3 -I tools/fetch_candles.py candles.json"""
import json, sys, time, urllib.request
STEP = {'1W': 604800000, '1D': 86400000, '4H': 14400000, '1H': 3600000, '15m': 900000, '5m': 300000, '1m': 60000}
WANT = {'BTCUSDT': {'1D': 60, '4H': 90, '1H': 200, '15m': 480, '5m': 576, '1m': 600}, 'ETHUSDT': {'1D': 60, '4H': 90, '1H': 200, '15m': 480, '5m': 576, '1m': 600},
        'SOLUSDT': {'1D': 64, '4H': 120, '1H': 200, '15m': 300}, 'XRPUSDT': {'1D': 64, '4H': 120, '1H': 200, '15m': 300}, 'XAUUSDT': {'1W': 30, '1D': 90, '4H': 120}}
def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'wave-map-snapshot'})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r)
def bitget(sym, tf, n):
    j = get(f'https://api.bitget.com/api/v2/mix/market/candles?symbol={sym}&productType=usdt-futures&granularity={tf}&limit={n}')
    if j.get('code') != '00000': raise RuntimeError(j.get('msg'))
    return [[int(k[0])] + [float(x) for x in k[1:6]] for k in j['data']]
def okx(sym, tf, n):
    inst = sym.replace('USDT', '-USDT-SWAP')
    j = get(f'https://www.okx.com/api/v5/market/candles?instId={inst}&bar={tf}&limit={min(n, 300)}')
    if j.get('code') != '0': raise RuntimeError(j.get('msg'))
    return [[int(k[0])] + [float(x) for x in k[1:6]] for k in reversed(j['data'])]
def even(rows, step):
    # evenly spaced bars; a missing slot repeats the previous close with no volume
    by = {r[0]: r for r in rows}; t0 = rows[0][0]; out = []
    for t in range(t0, rows[-1][0] + 1, step):
        r = by.get(t)
        if r: out.append(r[1:6])
        else: p = out[-1][3]; out.append([p, p, p, p, 0])
    return t0, out
path = sys.argv[1]
C = json.load(open(path))
used = set(); errors = []
for sym, tfs in WANT.items():
    for tf, n in tfs.items():
        rows = None
        for name, f in (('Bitget', bitget), ('OKX', okx)):
            try:
                rows = f(sym, tf, min(n + 5, 1000) if f is bitget else n + 5); used.add(name); break
            except Exception as e:
                errors.append(f'{name} {sym} {tf}: {e}')
        if not rows: continue
        rows = sorted(rows)[-n:]
        t0, c = even(rows, STEP[tf])
        C.setdefault(sym, {})[tf] = {'t0': t0, 'step': STEP[tf], 'c': c[-n:] if len(c) > n else c}
        if len(c) > n: C[sym][tf]['t0'] = t0 + (len(c) - n) * STEP[tf]
        time.sleep(0.15)
if not used:
    print('No source answered:', *errors, sep='\n'); sys.exit(1)
C['fetched'] = time.strftime('%Y-%m-%dT%H:%MZ', time.gmtime())
C['source'] = 'Bitget USDT-M perps public candles' if used == {'Bitget'} else 'USDT-M perps public candles (' + ', '.join(sorted(used)) + ')'
json.dump(C, open(path, 'w'), separators=(',', ':'))
print('ok', C['fetched'], sorted(used), *errors, sep='\n')
