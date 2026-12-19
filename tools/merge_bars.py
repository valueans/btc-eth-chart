"""Merge newer 15m bars into candles.json and rebuild the 1H, 4H and 1D tails from them.
Usage: python3 -I merge_bars.py candles.json new15m.json  (new15m.json: {"BTCUSDT":[[t,o,h,l,c,v],...],"ETHUSDT":[...]})"""
import json, sys
c = json.load(open(sys.argv[1])); new = json.load(open(sys.argv[2]))
def put(d, t, bar, keep):
    bars = {d['t0'] + i * d['step']: k for i, k in enumerate(d['c'])}
    bars[t] = bar
    ts = sorted(bars)[-keep:]
    assert all(ts[i] - ts[i-1] == d['step'] for i in range(1, len(ts))), 'gap'
    d['t0'] = ts[0]; d['c'] = [bars[x] for x in ts]
for sym, rows in new.items():
    m = c[sym]['15m']
    for r in rows: put(m, r[0], r[1:], 128)
    m15 = {m['t0'] + i * m['step']: k for i, k in enumerate(m['c'])}
    for tf, step, off, keep in (('1H', 3600000, 0, 96), ('4H', 14400000, 0, 90), ('1D', 86400000, 57600000, 60)):
        first = min(r[0] for r in rows); b0 = ((first - off) // step) * step + off
        b = b0
        while b <= max(m15):
            ks = [t for t in sorted(m15) if b <= t < b + step]
            if ks and min(ks) == b:
                seg = [m15[t] for t in ks]
                bar = [seg[0][0], max(x[1] for x in seg), min(x[2] for x in seg), seg[-1][3]]
                if tf == '1H': bar.append(round(sum(x[4] for x in seg)))
                if tf != '1H' or len(ks) == 4 or b + step > max(m15):
                    d = c[sym][tf]
                    old = {d['t0'] + i * d['step']: k for i, k in enumerate(d['c'])}
                    if tf != '1H' and b in old and len(ks) < step // 900000:  # partial coverage: extend old bar
                        o = old[b]; bar = [o[0], max(o[1], bar[1]), min(o[2], bar[2]), bar[3]]
                    put(d, b, bar, keep)
            b += step
json.dump(c, open(sys.argv[1], 'w'), separators=(',', ':'))
